// Chuyển sinh (giai đoạn 3, kiểu MU reset):
// - Đủ cấp REQ(n) thì được chuyển sinh: về cấp 1, điểm tiềm năng đã cộng trả lại hết (để cộng lại từ đầu).
// - Giữ nguyên: đồ đạc, bạc, võ học đã học, danh vọng.
// - Mỗi lần chuyển sinh: +BONUS_POINTS điểm tiềm năng vĩnh viễn, +DMG% sát thương, +LIFE% sinh lực.
// - Điểm võ học chỉ được cộng khi vượt cấp cao nhất từng đạt (P.peak), để không cày lại điểm võ học vô hạn.
export const REBIRTH = {
  MAX: 10,
  BONUS_POINTS: 30,
  DMG: 5, // % mỗi lần
  LIFE: 5, // % mỗi lần
};
// cấp cần để chuyển sinh lần thứ n+1 (n = số lần đã chuyển): 40, 45, 50, ... 85
export const reqLevel = (n) => 40 + n * 5;
// bạc cần: 5.000, 10.000, ...
export const reqGold = (n) => 5000 * (n + 1);

export function canRebirth(P) {
  const n = P.rebirth || 0;
  if (n >= REBIRTH.MAX) return { err: `Đã chuyển sinh tối đa ${REBIRTH.MAX} lần` };
  if (P.level < reqLevel(n)) return { err: `Cần đạt cấp ${reqLevel(n)}` };
  if (P.gold < reqGold(n)) return { err: `Cần ${reqGold(n)} lượng bạc` };
  return { ok: true };
}

// điểm tiềm năng của một nhân vật ở cấp lvl sau n lần chuyển sinh
export const pointsAt = (lvl, n) => (lvl - 1) * 5 + n * REBIRTH.BONUS_POINTS;

export function doRebirth(P) {
  const c = canRebirth(P);
  if (!c.ok) return c;
  const n = P.rebirth || 0;
  P.gold -= reqGold(n);
  P.peak = Math.max(P.peak || 0, P.level);
  P.rebirth = n + 1;
  P.level = 1;
  P.xp = 0;
  P.alloc = { str: 0, dex: 0, vit: 0, ene: 0, luk: 0 };
  P.points = pointsAt(1, P.rebirth);
  P.recalc();
  P.life = P.maxLife;
  P.mana = P.maxMana;
  return { ok: true, n: P.rebirth };
}

// cộng thêm vào totals của nhân vật (gọi trong recalc)
export const rebirthMods = (n) => (n ? { dmgPct: n * REBIRTH.DMG, lifePct: n * REBIRTH.LIFE } : {});
