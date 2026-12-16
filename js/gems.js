// Khảm ngọc (13/12, sửa lần 2): ngọc khảm vào LỖ TRÊN MÓN ĐỒ (it.holes = [id|null], 1–4 lỗ tung khi rơi).
// Đồ rơi ra chỉ có lỗ rỗng. Bán / vứt đồ thì ngọc trên đó tự về túi ngọc.
//
// - 6 loại ngọc × 5 cấp. id = loại + cấp, vd 'huyet3'. Ngọc nằm trong túi ngọc riêng (P.gems = { id: số viên }),
//   không chiếm ô hành trang (như Huyền Thiết).
// - Ghép: 3 viên cùng loại cùng cấp + bạc → 1 viên cấp trên, chắc chắn thành công.
// - Tháo ngọc: miễn phí, ngọc về túi ngọc.
// - Rơi từ quái (thường hiếm, tinh anh khá, thủ lĩnh chắc chắn) và rương. Nhặt như bạc (linh thú hút được).

import { BASES } from './data/items.js';
// (bản sao của items.js scaleOf, tránh import vòng items ↔ gems)
const scaleOf = (it, plvl) =>
  !it || it.pet || plvl == null
    ? 1
    : Math.min(1, Math.max(1, plvl) / Math.max(1, it.level || BASES[it.base]?.lvl || 1));

export const GEM_MAX = 5;
export const HOLES = 4; // tối đa 4 lỗ mỗi món
export const GEM_SLOTS = [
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
// loại ngọc: tên, màu, chỉ số, giá trị theo cấp 1..5
export const GEMS = {
  huyet: {
    name: 'Huyết Ngọc',
    color: 0xe03030,
    css: '#ff5a4a',
    stat: 'lifePct',
    v: [3, 6, 10, 15, 22],
  },
  kim: { name: 'Kim Ngọc', color: 0xf0c030, css: '#ffd24a', stat: 'dmgPct', v: [3, 6, 10, 15, 22] },
  bich: {
    name: 'Bích Ngọc',
    color: 0x30c070,
    css: '#4ade80',
    stat: 'gDefPct',
    v: [4, 8, 13, 20, 30],
  },
  tu: { name: 'Tử Ngọc', color: 0xb050f0, css: '#c084fc', stat: 'crit', v: [1, 1.5, 2.5, 4, 6] },
  lam: { name: 'Lam Ngọc', color: 0x3070f0, css: '#60a5fa', stat: 'aspd', v: [2, 3, 5, 8, 12] },
  bach: { name: 'Bạch Ngọc', color: 0xe8e8f0, css: '#e5e7eb', stat: 'find', v: [4, 8, 13, 20, 30] },
};
export const GEM_KINDS = Object.keys(GEMS);
const TIER = ['', 'Thô', 'Thường', 'Tinh', 'Hoàn Mỹ', 'Thần Phẩm'];
// text chỉ số riêng (Bích Ngọc: % phòng thủ toàn thân, khác dòng defPct của từng món)
const GEM_STAT_TEXT = {
  lifePct: 'Sinh lực +{v}%',
  dmgPct: 'Sát thương +{v}%',
  gDefPct: 'Phòng thủ toàn thân +{v}%',
  crit: 'Chí mạng +{v}%',
  aspd: 'Tốc đánh +{v}%',
  find: 'Tìm báu +{v}%',
};

export const gemId = (kind, lv) => kind + lv;
export function parseGem(id) {
  const m = /^([a-z]+)(\d)$/.exec(id || '');
  return m && GEMS[m[1]] ? { kind: m[1], lv: +m[2], G: GEMS[m[1]] } : null;
}
export const gemName = (id) => {
  const g = parseGem(id);
  return g ? `${g.G.name} ${TIER[g.lv]} (cấp ${g.lv})` : id;
};
export const gemValue = (id) => {
  const g = parseGem(id);
  return g ? g.G.v[g.lv - 1] : 0;
};
export const gemText = (id) => {
  const g = parseGem(id);
  return g ? GEM_STAT_TEXT[g.G.stat].replace('{v}', g.G.v[g.lv - 1]) : '';
};
export const gemCss = (id) => parseGem(id)?.G.css || '#fff';

// ---------------------------------------------------------------- lỗ khảm (trên món đồ)
// it.holes = [id|null, ...] dài 1–4, tung khi đồ rơi ra. Mọi lỗ đều mở sẵn.
export const holeOpen = () => true;
// số lỗ: 1–4 ngẫu nhiên (1: 40%, 2: 30%, 3: 20%, 4: 10%); thủ lĩnh / tinh anh dễ ra nhiều lỗ hơn
export function rollHoles(q = 1) {
  const r = Math.random() / (q >= 1.15 ? 1.6 : q > 1 ? 1.25 : 1);
  const n = r < 0.1 ? 4 : r < 0.3 ? 3 : r < 0.6 ? 2 : 1;
  return Array(n).fill(null);
}
export const canHole = (it) => !!it && !!it.slot && it.slot !== 'pet' && !it.potion;
export const holesOf = (P, slot) => P.equip?.[slot]?.holes || [];
// cộng chỉ số của mọi viên ngọc trên đồ đang mặc
// plvl: cấp nhân vật → ngọc bị áp chế theo cấp món chứa nó (4b)
export function gemMods(equip = {}, plvl = null) {
  const t = {};
  for (const it of Object.values(equip)) {
    const f = scaleOf(it, plvl);
    for (const id of it?.holes || []) {
      const g = id && parseGem(id);
      if (g) t[g.G.stat] = (t[g.G.stat] || 0) + g.G.v[g.lv - 1] * f;
    }
  }
  return t;
}
// tháo hết ngọc trên một món về túi (trước khi bán / vứt)
export function stripGems(P, it) {
  let n = 0;
  (it?.holes || []).forEach((id, i) => {
    if (id) (give(P, id), (it.holes[i] = null), n++);
  });
  return n;
}
export const gemCount = (P) => Object.values(P.gems || {}).reduce((s, n) => s + n, 0);
const take = (P, id) => {
  if (!(P.gems && P.gems[id] > 0)) return false;
  if (--P.gems[id] <= 0) delete P.gems[id];
  return true;
};
const give = (P, id, n = 1) => {
  P.gems = P.gems || {};
  P.gems[id] = (P.gems[id] || 0) + n;
};

// khảm viên `id` (lấy từ túi ngọc) vào lỗ `i` của ô; lỗ đang có ngọc thì viên cũ về túi
export function socket(P, slot, i, id) {
  const it = P.equip?.[slot];
  if (!it) return { err: 'Ô này chưa mặc đồ' };
  const h = it.holes || [];
  if (i >= h.length) return { err: `${it.name} chỉ có ${h.length} lỗ ngọc` };
  if (!parseGem(id) || !take(P, id)) return { err: 'Không còn viên ngọc này' };
  const old = h[i];
  if (old) give(P, old);
  h[i] = id;
  return { ok: true, old };
}
export function unsocket(P, slot, i) {
  const h = holesOf(P, slot),
    id = h[i];
  if (!id) return { err: 'Lỗ này đang trống' };
  give(P, id);
  h[i] = null;
  return { ok: true, id };
}

// ---------------------------------------------------------------- ghép ngọc
export const mergeCost = (lv) => Math.round(400 * Math.pow(4, lv - 1)); // 1→2: 400, 2→3: 1600, 3→4: 6400, 4→5: 25600
export function merge(P, id) {
  const g = parseGem(id);
  if (!g) return { err: 'Ngọc không hợp lệ' };
  if (g.lv >= GEM_MAX) return { err: 'Ngọc đã đạt cấp cao nhất' };
  if ((P.gems?.[id] || 0) < 3) return { err: 'Cần 3 viên cùng loại cùng cấp' };
  const c = mergeCost(g.lv);
  if (P.gold < c) return { err: `Thiếu bạc (cần ${c} lượng)` };
  P.gold -= c;
  for (let k = 0; k < 3; k++) take(P, id);
  const to = gemId(g.kind, g.lv + 1);
  give(P, to);
  return { ok: true, to, gold: c };
}
// ghép hết được bao nhiêu thì ghép (cấp thấp trước để dồn lên); chừa lại `keep` bạc
export function mergeAll(P, keep = 0) {
  const r = { n: 0, gold: 0 };
  for (let lv = 1; lv < GEM_MAX; lv++)
    for (const k of GEM_KINDS) {
      const id = gemId(k, lv);
      while ((P.gems?.[id] || 0) >= 3 && P.gold - mergeCost(lv) >= keep) {
        const o = merge(P, id);
        if (!o.ok) break;
        r.n++;
        r.gold += o.gold;
      }
    }
  return r;
}

// ---------------------------------------------------------------- khảm tốt nhất
// gom hết ngọc (túi + trên đồ đang mặc + đồ trong hành trang), rồi lần lượt đặt viên làm lực chiến tăng nhiều
// nhất vào từng lỗ của đồ đang mặc. evalFn(): điểm lực chiến hiện tại (gọi sau khi đổi ngọc; nó tự recalc)
export function bestFit(P, evalFn) {
  const eq = GEM_SLOTS.map((s) => P.equip[s]).filter((it) => it && it.holes),
    before = JSON.stringify(eq.map((it) => it.holes));
  for (const it of [...eq, ...(P.inv || [])]) if (it && it.holes) stripGems(P, it);
  for (const it of eq)
    for (let i = 0; i < it.holes.length; i++) {
      const ids = Object.keys(P.gems || {}).filter((id) => P.gems[id] > 0);
      if (!ids.length) break;
      let best = null,
        bv = -Infinity;
      for (const id of ids) {
        it.holes[i] = id;
        const v = evalFn() + gemValue(id) * 1e-6; // (ngang nhau: lấy viên chỉ số lớn hơn)
        if (v > bv) ((bv = v), (best = id));
      }
      it.holes[i] = null;
      take(P, best);
      it.holes[i] = best;
    }
  evalFn();
  return { changed: JSON.stringify(eq.map((it) => it.holes)) !== before };
}

// ---------------------------------------------------------------- rơi ngọc
export function gemDrop({ boss = false, champion = false, chest = 0, level = 1 }) {
  const p = chest === 2 ? 1 : chest ? 0.3 : boss ? 1 : champion ? 0.2 : 0.012;
  if (Math.random() >= p) return null;
  // cấp ngọc: quái cấp cao, thủ lĩnh, rương thủ lĩnh dễ ra cấp 2–3
  let lv = 1;
  const up = Math.min(0.45, level / 150) + (boss || chest === 2 ? 0.3 : 0);
  if (Math.random() < up) lv++;
  if (lv === 2 && Math.random() < up / 3) lv++;
  return gemId(GEM_KINDS[Math.floor(Math.random() * GEM_KINDS.length)], lv);
}
