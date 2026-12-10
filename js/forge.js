// Cường hóa trang bị +1..+15 (giai đoạn 3, kiểu MU).
//
// - Nguyên liệu: Huyền Thiết (P.mat, một con số, không chiếm ô túi) + bạc. Quái rơi Huyền Thiết, nhặt như bạc.
// - Mỗi cấp + tăng sát thương (binh khí) / phòng thủ (giáp) của món đồ theo bonus(plus).
// - Tỉ lệ thành công giảm dần. Thất bại: dưới +10 chỉ mất nguyên liệu; từ +10 trở lên tụt 1 cấp. Không bao giờ vỡ đồ.
// - Khi lên mạng (giai đoạn 4): việc tung xúc xắc phải chuyển lên server.
import { value } from './items.js';

export const MAX_PLUS = 15;
// tỉ lệ thành công (%) khi nâng từ +n lên +(n+1), chỉ số = n
// (kỳ vọng: +10 ≈ 13 lần thử / ~280 Huyền Thiết; +15 ≈ 257 lần / ~18.000 Huyền Thiết cho 1 món)
export const RATE = [100, 100, 100, 95, 90, 80, 70, 60, 55, 50, 45, 40, 35, 30, 25];
// từ cấp này trở lên, thất bại bị tụt 1 cấp
export const DROP_FROM = 10;

export { plusBonus as bonus, plusMul } from './items.js';

// chi phí để nâng món đồ đang ở +n
export const cost = (it) => {
  const n = it.plus || 0;
  return {
    mat: Math.ceil(Math.pow(n + 1, 1.6)),
    gold: Math.round(value({ ...it, plus: 0 }) * (1 + n) * 0.8),
  };
};

export const canForge = (it) => it && !it.potion && (it.dmg || it.def) && (it.plus || 0) < MAX_PLUS;

// thử cường hóa một món; trả về { ok, from, to } hoặc { err }
export function forge(P, it, rnd = Math.random) {
  if (!canForge(it)) return { err: 'Món này không cường hóa được' };
  const c = cost(it);
  if ((P.mat || 0) < c.mat) return { err: `Thiếu Huyền Thiết (cần ${c.mat})` };
  if (P.gold < c.gold) return { err: `Thiếu bạc (cần ${c.gold} lượng)` };
  P.mat -= c.mat;
  P.gold -= c.gold;
  const from = it.plus || 0,
    ok = rnd() * 100 < RATE[from];
  it.plus = ok ? from + 1 : from >= DROP_FROM ? from - 1 : from;
  if (!it.plus) delete it.plus;
  return { ok, from, to: it.plus || 0 };
}
