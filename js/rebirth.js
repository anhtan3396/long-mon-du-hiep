// Chuyển sinh (giai đoạn 3, kiểu MU reset):
// - Đủ cấp REQ(n) thì được chuyển sinh: về cấp 1, điểm tiềm năng đã cộng trả lại hết (để cộng lại từ đầu).
// - Giữ nguyên: đồ đạc, bạc, võ học đã học, danh vọng.
// - Mỗi lần chuyển sinh: +BONUS_POINTS điểm tiềm năng vĩnh viễn, +DMG% sát thương, +LIFE% sinh lực.
// - Điểm võ học chỉ được cộng khi vượt cấp cao nhất từng đạt (P.peak), để không cày lại điểm võ học vô hạn.
// - Sau chuyển sinh: võ học có yêu cầu cấp cao hơn cấp hiện tại tạm khóa tới khi đủ cấp (actors.js lvl/recalc).
// Chuyển kiếp (13/12): đủ MAX lần chuyển sinh + cấp KIEP.LEVEL thì chuyển kiếp: số lần chuyển sinh về 0,
// mỗi kiếp tính bằng KIEP.POWER lần chuyển sinh (lớn hơn 10 lần đã bỏ) → mạnh hơn, rồi chuyển sinh tiếp từ đầu.
import { bestPassive } from './data/classes.js';

export const REBIRTH = {
  MAX: 10,
  BONUS_POINTS: 30,
  DMG: 5, // % mỗi lần
  LIFE: 5, // % mỗi lần
};
export const KIEP = {
  MAX: 10,
  LEVEL: 120, // cấp cần (sau đủ 10 lần chuyển sinh) — 16/12: 90 → 120 (cấp tối đa 200)
  POWER: 12, // 1 kiếp = 12 lần chuyển sinh: +360 điểm tiềm năng, +60% sát thương, +60% sinh lực
};
// cấp cần để chuyển sinh: cố định cấp 90 (16/12, kế hoạch võ học: đã có chiêu trấn phái)
export const reqLevel = () => 90;
// bạc cần: 5.000, 10.000, ...
export const reqGold = (n) => 5000 * (n + 1);
// chuyển kiếp lần k+1: 200.000, 400.000, ...
export const kiepGold = (k) => 200000 * (k + 1);
// sức mạnh chuyển sinh quy đổi: mỗi kiếp = POWER lần
export const rbPower = (P) => (P.kiep || 0) * KIEP.POWER + (P.rebirth || 0);

export function canRebirth(P) {
  const n = P.rebirth || 0;
  if (n >= REBIRTH.MAX) return { err: `Đã chuyển sinh tối đa ${REBIRTH.MAX} lần, hãy chuyển kiếp` };
  if (P.level < reqLevel(n)) return { err: `Cần đạt cấp ${reqLevel(n)}` };
  if (P.gold < reqGold(n)) return { err: `Cần ${reqGold(n)} lượng bạc` };
  return { ok: true };
}
export function canKiep(P) {
  const k = P.kiep || 0;
  if (k >= KIEP.MAX) return { err: `Đã chuyển kiếp tối đa ${KIEP.MAX} lần` };
  if ((P.rebirth || 0) < REBIRTH.MAX) return { err: `Cần chuyển sinh đủ ${REBIRTH.MAX} lần` };
  if (P.level < KIEP.LEVEL) return { err: `Cần đạt cấp ${KIEP.LEVEL}` };
  if (P.gold < kiepGold(k)) return { err: `Cần ${kiepGold(k)} lượng bạc` };
  return { ok: true };
}

// điểm tiềm năng của một nhân vật ở cấp lvl với sức mạnh chuyển sinh quy đổi pw (rbPower)
export const pointsAt = (lvl, pw) => (lvl - 1) * 5 + pw * REBIRTH.BONUS_POINTS;

// về cấp 1: ký ức tiền kiếp giữ 1 nội công mạnh nhất của lộ tuyến vừa đi, rồi được chọn lại lộ tuyến
function reset(P) {
  if (P.route != null) P.mem = bestPassive(P.cls, P.skills || {}, P.route) || P.mem || null;
  P.route = null;
  P.peak = Math.max(P.peak || 0, P.level);
  P.level = 1;
  P.xp = 0;
  P.alloc = { str: 0, dex: 0, vit: 0, ene: 0, luk: 0 };
  P.points = pointsAt(1, rbPower(P));
  P.recalc();
  P.life = P.maxLife;
  P.mana = P.maxMana;
}

export function doRebirth(P) {
  const c = canRebirth(P);
  if (!c.ok) return c;
  const n = P.rebirth || 0;
  P.gold -= reqGold(n);
  P.rebirth = n + 1;
  P.spoints = (P.spoints || 0) + 2; // (+2 điểm võ học mỗi lần chuyển sinh)
  reset(P);
  return { ok: true, n: P.rebirth };
}
export function doKiep(P) {
  const c = canKiep(P);
  if (!c.ok) return c;
  const k = P.kiep || 0;
  P.gold -= kiepGold(k);
  P.kiep = k + 1;
  P.rebirth = 0;
  P.spoints = (P.spoints || 0) + 2;
  reset(P);
  return { ok: true, k: P.kiep };
}

// cộng thêm vào totals của nhân vật (gọi trong recalc). 16/12: thêm +1% tốc đánh, +1% giảm hồi chiêu mỗi lần
// (aspdX / cdrX: cộng ngoài giới hạn, xem actors.js recalc)
export const rebirthMods = (pw) =>
  pw ? { dmgPct: pw * REBIRTH.DMG, lifePct: pw * REBIRTH.LIFE, aspdX: pw, cdrX: pw } : {};
// "2 kiếp · 3 chuyển" / "3 chuyển" / ''
export const rbText = (s) =>
  [s.kiep ? `${s.kiep} kiếp` : '', s.rebirth ? `${s.rebirth} chuyển` : '']
    .filter(Boolean)
    .join(' · ');
