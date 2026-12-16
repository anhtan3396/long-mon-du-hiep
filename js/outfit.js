// Phối đồ thông minh (13/12): tìm cách mặc mạnh nhất từ đồ đang mặc + hành trang (+ kho khi ở trong thành),
// tính cả hiệu ứng bộ 2/4/6/8/10 món. Không cần lựa từng món nữa.
//
// Cách tìm: thử nhiều điểm xuất phát (đồ đang mặc, và với mỗi bộ đang có món: mặc hết các món tốt nhất của bộ đó),
// rồi leo đồi: đổi từng ô sang món khác nếu lực chiến tăng, tới khi không đổi được nữa. Lấy kết quả cao nhất.
// Mỗi ô chỉ xét vài món mạnh nhất + mọi món đồ bộ, nên chạy nhanh dù túi đầy.
import { SETS } from './data/items.js';
import { pieceOf, setCount } from './items.js';
import { canWield, slotsOf } from './gear.js';

export const OUTFIT_SLOTS = [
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
const TOP = 4; // mỗi ô giữ bao nhiêu món thường mạnh nhất để thử

const wearable = (P, it) => it && !it.potion && !it.pet && it.slot && canWield(P.cls, it); // (4b: không chặn cấp nữa, đồ cấp cao bị áp chế trong recalc)

// đo lực chiến khi mặc `eq` (map ô → món), rồi trả lại đồ cũ
function measure(P, eq, scoreFn) {
  const old = {};
  for (const s of OUTFIT_SLOTS) {
    old[s] = P.equip[s];
    P.equip[s] = eq[s] || null;
  }
  P.recalc();
  const v = scoreFn(P);
  for (const s of OUTFIT_SLOTS) P.equip[s] = old[s];
  return v;
}
// mỗi ô: các món có thể đặt vào
function candidates(P, pool, scoreFn) {
  const by = {};
  for (const s of OUTFIT_SLOTS) by[s] = [];
  for (const it of pool) for (const s of slotsOf(it)) by[s].push(it);
  // món thường: chỉ giữ TOP món mạnh nhất khi mặc riêng vào ô đó (trên nền đồ đang mặc)
  const cur = Object.fromEntries(OUTFIT_SLOTS.map((s) => [s, P.equip[s]]));
  for (const s of OUTFIT_SLOTS) {
    const plain = by[s].filter((it) => !it.set),
      sets = by[s].filter((it) => it.set);
    plain.forEach((it) => (it._v = measure(P, { ...cur, [s]: it }, scoreFn)));
    plain.sort((a, b) => b._v - a._v);
    by[s] = [...plain.slice(0, TOP), ...sets];
    for (const it of plain) delete it._v;
  }
  return by;
}
// leo đồi từ một cách mặc
function climb(P, start, by, scoreFn, fixed = new Set()) {
  const eq = { ...start };
  let best = measure(P, eq, scoreFn);
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (const s of OUTFIT_SLOTS) {
      if (fixed.has(s)) continue;
      const was = eq[s];
      let pick = was;
      for (const it of [null, ...by[s]]) {
        if (it === was) continue;
        if (it && OUTFIT_SLOTS.some((o) => o !== s && eq[o] === it)) continue; // (một món chỉ mặc 1 ô)
        if (!it && was == null) continue;
        eq[s] = it;
        const v = measure(P, eq, scoreFn) + (it ? 0 : -1); // (không cởi trống ô khi ngang điểm)
        if (v > best) {
          best = v;
          pick = it;
          moved = true;
        }
      }
      eq[s] = pick;
    }
    if (!moved) break;
  }
  return { eq, v: best };
}
// đặt các món tốt nhất của bộ `id` vào ô (mỗi món trong bộ 1 lần, món mạnh hơn trước), giữ nguyên ô khác
function seedSet(P, base, by, id, scoreFn) {
  const eq = { ...base },
    used = new Set();
  const pieces = [];
  for (const s of OUTFIT_SLOTS) for (const it of by[s]) if (it.set === id) pieces.push(it);
  const uniq = [...new Set(pieces)];
  uniq.forEach((it) => (it._v = (it.level || 0) * 10 + (it.rarity || 0)));
  uniq.sort((a, b) => b._v - a._v);
  for (const it of uniq) {
    delete it._v;
    const k = pieceOf(it);
    if (used.has(k)) continue;
    const s = slotsOf(it).find((s) => !(eq[s] && eq[s].set === id));
    if (!s) continue;
    if (OUTFIT_SLOTS.some((o) => eq[o] === it)) continue;
    used.add(k);
    eq[s] = it;
  }
  return eq;
}
// các bộ có trong pool (kể cả đang mặc): { id, name, have, total }
export function setsOwned(P, pool) {
  const out = {};
  for (const it of pool)
    if (it && it.set && SETS[it.set] && wearable(P, it)) {
      const o = (out[it.set] = out[it.set] || {
        id: it.set,
        name: SETS[it.set].name,
        total: SETS[it.set].pieces.length,
        p: new Set(),
      });
      o.p.add(pieceOf(it));
    }
  return Object.values(out)
    .map((o) => ({ id: o.id, name: o.name, total: o.total, have: o.p.size }))
    .sort((a, b) => b.have - a.have);
}
// tìm cách mặc mạnh nhất. force: bắt buộc mặc bộ này (vẫn leo đồi nhưng không bỏ món của bộ)
export function bestOutfit(P, pool, scoreFn, force = null) {
  pool = [...new Set(pool.filter((it) => wearable(P, it)))];
  const worn = Object.fromEntries(OUTFIT_SLOTS.map((s) => [s, P.equip[s] || null]));
  const by = candidates(P, pool, scoreFn);
  const starts = [worn];
  if (force) starts.length = 0;
  const ids = force ? [force] : [...new Set(pool.filter((it) => it.set).map((it) => it.set))];
  for (const id of ids) starts.push(seedSet(P, worn, by, id, scoreFn));
  let best = null;
  for (const st of starts) {
    let r;
    if (force) {
      // giữ cố định các ô đã đặt món của bộ, chỉ leo đồi ở các ô còn lại
      const keep = new Set(OUTFIT_SLOTS.filter((s) => st[s] && st[s].set === force)),
        by2 = Object.fromEntries(
          OUTFIT_SLOTS.map((s) => [s, by[s].filter((it) => it.set !== force)]),
        );
      r = climb(P, st, by2, scoreFn, keep);
    } else r = climb(P, st, by, scoreFn);
    if (!best || r.v > best.v) best = r;
  }
  P.recalc();
  best.sets = setCount(best.eq);
  return best;
}
