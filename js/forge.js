// Cường hóa trang bị +1..+15 (giai đoạn 3, kiểu MU).
// 12/12: cấp + thuộc về Ô TRANG BỊ (P.plus[slot]), không thuộc món đồ → thay đồ mới vẫn giữ nguyên cấp cường hóa.
// Cả 10 ô đều cường hóa được: binh khí (sát thương), giáp (phòng thủ), nhẫn/ngọc bội (các dòng chỉ số, một nửa mức).
//
// - Nguyên liệu: Huyền Thiết (P.mat, một con số, không chiếm ô túi) + bạc. Quái rơi Huyền Thiết, nhặt như bạc.
// - Mỗi cấp + tăng sát thương (binh khí) / phòng thủ (giáp) của món đồ theo bonus(plus).
// - Tỉ lệ thành công giảm dần. Thất bại: dưới +10 chỉ mất nguyên liệu; từ +10 trở lên tụt 1 cấp. Không bao giờ vỡ đồ.
// - Khi lên mạng (giai đoạn 4): việc tung xúc xắc phải chuyển lên server.

export const MAX_PLUS = 15;
// tỉ lệ thành công (%) khi nâng từ +n lên +(n+1), chỉ số = n
// (kỳ vọng: +10 ≈ 13 lần thử / ~280 Huyền Thiết; +15 ≈ 257 lần / ~18.000 Huyền Thiết cho 1 món)
export const RATE = [100, 100, 100, 95, 90, 80, 70, 60, 55, 50, 45, 40, 35, 30, 25];
// từ cấp này trở lên, thất bại bị tụt 1 cấp
export const DROP_FROM = 10;

export { plusBonus as bonus, plusMul } from './items.js';

export const FORGE_SLOTS = [
  'weapon',
  'head',
  'body',
  'acc',
  'arms',
  'legs',
  'feet',
  'amulet',
  'ring',
  'ring2',
];
export const plusOf = (P, slot) => (P.plus && P.plus[slot]) || 0;
// chi phí để nâng ô đang ở +n
export const cost = (P, slot) => {
  const n = plusOf(P, slot);
  return {
    mat: Math.ceil(Math.pow(n + 1, 1.6)),
    gold: Math.round(300 * Math.pow(n + 1, 1.5)),
  };
};

export const canForge = (P, slot) => FORGE_SLOTS.includes(slot) && plusOf(P, slot) < MAX_PLUS;

// cường hóa tất cả: luôn nâng ô thấp nhất trước (đều tay), tới khi mọi ô đạt +target hoặc hết Huyền Thiết / bạc
// keep: giữ lại ít nhất ngần này bạc (treo máy còn tiền mua thuốc)
export function forgeAll(P, target, keep = 0, rnd = Math.random) {
  const r = { tries: 0, ok: 0, fail: 0, mat: 0, gold: 0 };
  target = Math.min(MAX_PLUS, target);
  for (let k = 0; k < 3000; k++) {
    let s = null;
    for (const x of FORGE_SLOTS)
      if (plusOf(P, x) < target && (!s || plusOf(P, x) < plusOf(P, s))) s = x;
    if (!s) break;
    const c = cost(P, s);
    if ((P.mat || 0) < c.mat || P.gold - c.gold < keep) break;
    const o = forge(P, s, rnd);
    r.tries++;
    r.mat += c.mat;
    r.gold += c.gold;
    o.ok ? r.ok++ : r.fail++;
  }
  return r;
}
// thử cường hóa một ô; trả về { ok, from, to } hoặc { err }
export function forge(P, slot, rnd = Math.random) {
  if (!canForge(P, slot)) return { err: 'Ô này đã cường hóa tối đa' };
  const c = cost(P, slot);
  if ((P.mat || 0) < c.mat) return { err: `Thiếu Huyền Thiết (cần ${c.mat})` };
  if (P.gold < c.gold) return { err: `Thiếu bạc (cần ${c.gold} lượng)` };
  P.mat -= c.mat;
  P.gold -= c.gold;
  const from = plusOf(P, slot),
    ok = rnd() * 100 < RATE[from];
  P.plus = P.plus || {};
  P.plus[slot] = ok ? from + 1 : from >= DROP_FROM ? from - 1 : from;
  return { ok, from, to: P.plus[slot] };
}
