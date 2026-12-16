// Items: making them (rarity, affixes, names, dye), what they add up to on a character, what they are worth, and how
// they read in a tooltip.
import {
  BASES,
  AFFIX,
  STATS,
  RARE_A,
  RARE_B,
  UNIQUES,
  POTIONS,
  SLOTS,
  SETS,
  WPN_WORD,
  PROCS,
} from './data/items.js';
import { rollHoles, canHole, gemName, gemText, gemCss } from './gems.js';
import { PET_KINDS, PET_TIER, PET_MUL, PET_EXTRA, petRange } from './data/pets.js';

// % cộng thêm ở +n (cường hóa): mỗi cấp +6%, từ +10 thêm +6%/cấp → +15 = +120%
export const plusBonus = (n) => (n || 0) * 6 + Math.max(0, (n || 0) - 9) * 6;
export const plusMul = (n) => 1 + plusBonus(n) / 100;
// (13/12: Nội lực không còn là dòng gốc cố định, mà là một dòng ngẫu nhiên — dòng 'mana' trong AFFIX, mọi ô đều ra được)
// lỗ ngọc trên món đồ: đồ rơi ra có 1–4 lỗ rỗng; save cũ chưa có lỗ thì tung một lần
export function upgradeHoles(it) {
  if (canHole(it) && !it.holes) it.holes = rollHoles(it.q || 1);
  return it;
}
export const plusName = (it) => (it.plus ? `+${it.plus} ` : '') + it.name;
// Huyền Thiết (nguyên liệu cường hóa) rơi từ quái/rương
export function matDrop({ boss = false, champion = false, chest = 0, level = 1 }) {
  const lv = 1 + Math.floor(level / 10);
  if (chest) return chest === 2 ? 3 + lv : Math.random() < 0.6 ? lv : 0;
  if (boss) return 5 + lv * 2;
  if (champion) return Math.random() < 0.6 ? lv : 0;
  return Math.random() < 0.06 ? 1 : 0;
}

const PROC_SET = new Set(PROCS.map((a) => a.stat));

// ---------------------------------------------------------------- linh thú
// phẩm: 0 Phàm, 1 Linh, 2 Tiên, 3 Thần (màu như đồ Trắng/Lam/Vàng/Hoàng kim)
export function makePet(level, { kind = null, tier = null } = {}) {
  kind = kind || pick(Object.keys(PET_KINDS));
  if (tier == null) {
    const r = Math.random() * 100;
    tier = r < 4 ? 3 : r < 16 ? 2 : r < 46 ? 1 : 0;
  }
  const K = PET_KINDS[kind],
    roll = ([, a, b, g]) =>
      Math.max(1, Math.round((a + Math.random() * (b - a)) * (1 + level * g))),
    mods = {};
  for (const m of K.main) mods[m[0]] = Math.round(roll(m) * PET_MUL[tier]);
  const ex = [...PET_EXTRA].sort(() => Math.random() - 0.5);
  for (let i = 0, n = 0; n < tier && i < ex.length; i++) {
    if (mods[ex[i][0]] != null) continue;
    mods[ex[i][0]] = roll(ex[i]);
    n++;
  }
  return {
    id: uid++,
    base: 'pet',
    slot: 'pet',
    pet: kind,
    rarity: tier,
    level,
    mods,
    icon: 'Thú',
    name: `${PET_TIER[tier]} · ${K.name}`,
    sub: `Linh thú ${K.role}`,
  };
}
// linh thú rơi: thủ lĩnh 25%, tinh anh 2%, quái thường 0,15%
export function petDrop({ boss = false, champion = false, level = 1 }) {
  const r = Math.random();
  if (r < (boss ? 0.25 : champion ? 0.02 : 0.0015))
    return makePet(level, boss && Math.random() < 0.5 ? { tier: Math.random() < 0.3 ? 3 : 2 } : {});
  return null;
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const DYE_HUES = [0, 0.05, 0.1, 0.14, 0.33, 0.5, 0.6, 0.66, 0.78, 0.9];
let uid = 1;

// sát thương/phòng thủ gốc theo độ hiếm: trắng < lam < vàng < hoàng kim (cùng cấp đồ thì đồ hiếm hơn luôn mạnh hơn)
// (4 = đồ bộ, màu lục: gốc giữa Vàng và Hoàng kim, mạnh nhờ hiệu ứng bộ)
const RARITY_BASE = [1, 1.06, 1.15, 1.3, 1.22];
// chỉ số không lớn theo cấp: những dòng đồ thường cũng không lớn (flat) hoặc không có ở đồ thường (tầng võ học…)
const isFlat = (stat) => {
  const a = AFFIX.find((x) => x.stat === stat);
  return !a || !!a.flat;
};
// giá trị cao nhất một dòng chỉ số đồ Vàng có thể ra ở cấp này
function affixMax(stat, level) {
  const a = AFFIX.find((x) => x.stat === stat);
  if (!a) return 0;
  return Math.round(a.r[1] * (a.flat ? 1 : 1 + level * 0.08) * 1.1);
}
// loại đồ cao nhất cùng ô (và cùng loại binh khí) mặc được ở cấp này
function bestBase(base, level) {
  const B0 = BASES[base];
  let best = base;
  for (const [k, B] of Object.entries(BASES))
    if (
      B.slot === B0.slot &&
      B.kind === B0.kind &&
      !B.alt === !B0.alt &&
      B.lvl <= level + 1 &&
      B.lvl > BASES[best].lvl
    )
      best = k;
  return best;
}
export const UNIQUE_V = 2;
// đồ Hoàng kim (cam) theo cấp rơi: loại đồ gốc tốt nhất ở cấp đó (+30% sát thương/phòng thủ gốc),
// mỗi dòng chỉ số lớn theo cấp, nằm trong khoảng 80%–110% dòng tốt nhất đồ Vàng cùng cấp có thể ra
export function makeUnique(U, level) {
  const B0 = BASES[U.base],
    k0 = 1 + B0.lvl * 0.08,
    k = 1 + level * 0.08,
    mods = {};
  for (const [stat, v] of Object.entries(U.mods)) {
    if (isFlat(stat)) {
      mods[stat] = v;
      continue;
    }
    const grown = (v * k) / k0,
      top = affixMax(stat, level) || grown;
    mods[stat] = Math.round(Math.min(top * 1.1, Math.max(top * 0.8, grown)));
  }
  return finish({
    base: bestBase(U.base, level),
    rarity: 3,
    name: U.name,
    mods,
    dye: U.dye,
    level,
    uv: UNIQUE_V,
  });
}
// một món đồ bộ của phái `cls` theo cấp rơi: loại đồ gốc tốt nhất ở cấp đó, chỉ số lớn theo cấp (70–100% dòng tốt nhất đồ Vàng)
// nguồn rơi (13/12): thủ lĩnh / rương thủ lĩnh ×1,15, tinh anh ×1,07 lên mọi dòng ngẫu nhiên, và dễ ra nhiều dòng hơn
export const SRC_Q = { boss: 1.15, champion: 1.07 };
// số dòng ngẫu nhiên: từ `min`, mỗi lần tung trúng thì thêm 1 dòng, tối đa 6. Map càng cao, thủ lĩnh càng dễ ra nhiều dòng
export const MAX_LINES = 6;
export function lineCount(min, level, q = 1, max = MAX_LINES) {
  const p = Math.min(0.62, 0.12 + level / 220 + (q >= SRC_Q.boss ? 0.25 : q > 1 ? 0.12 : 0));
  let n = min;
  while (n < max && Math.random() < p) n++;
  return n;
}
export function makeSetItem(cls, level, piece = null, kind = null, q = 1) {
  const S = SETS[cls];
  if (!S) return null;
  // binh khí của bộ chung theo loại binh khí người nhặt dùng (không biết loại thì bỏ món binh khí)
  const ok = S.pieces.filter((p) => !p.wpn || kind),
    P0 = piece || pick(ok),
    P = P0.wpn
      ? { ...P0, base: kind + '1', name: P0.name + ' ' + (WPN_WORD[kind] || 'Binh Khí') }
      : P0,
    k = 1 + level * 0.08,
    k0 = 1 + BASES[P.base].lvl * 0.08,
    mods = {};
  for (const [stat, v] of Object.entries(P.mods)) {
    if (isFlat(stat)) {
      mods[stat] = v;
      continue;
    }
    const grown = (v * k) / k0,
      top = affixMax(stat, level) || grown;
    mods[stat] = Math.round(Math.min(top, Math.max(top * 0.7, grown)));
  }
  const base = bestBase(P.base, level);
  addRandomLines(
    mods,
    BASES[base],
    level,
    lineCount(SET_EXTRA, level, q, MAX_LINES - Object.keys(mods).length),
    q,
  ); // (cả món tối đa 6 dòng)
  return finish({
    base,
    rarity: 4,
    name: P.name,
    set: cls,
    piece: S.pieces.indexOf(P0), // (món thứ mấy trong bộ: 2 món trùng chỉ tính 1)
    mods,
    dye: S.dye,
    level,
    sv: SET_V,
    q: q > 1 ? q : undefined,
  });
}
// đồ bộ (13/12): ngoài 2 dòng cố định của món, thêm 2 dòng ngẫu nhiên như đồ Vàng
export const SET_V = 2;
const SET_EXTRA = 2;
function addRandomLines(mods, B, level, n, q = 1) {
  const pool = AFFIX.filter(
    (a) =>
      a.slots.includes(B.slot) &&
      (!a.kinds || !B.kind || a.kinds.includes(B.kind)) &&
      !(a.stat in mods) &&
      (!a.rare || Math.random() < a.rare),
  );
  for (let i = 0; i < n && pool.length; i++) {
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    mods[a.stat] = Math.round(
      (a.r[0] + Math.random() * (a.r[1] - a.r[0])) * (a.flat ? 1 : (1 + level * 0.08) * q) * 1.1,
    );
  }
}
// đồ bộ trong save cũ (chỉ 2 dòng): thêm 2 dòng ngẫu nhiên, giữ nguyên mọi thứ khác
export function upgradeSet(it) {
  if (!it || it.rarity !== 4 || !it.set || (it.sv || 1) >= SET_V || !BASES[it.base]) return it;
  it.mods = { ...(it.mods || {}) };
  addRandomLines(it.mods, BASES[it.base], it.level || BASES[it.base].lvl, SET_EXTRA);
  it.sv = SET_V;
  return it;
}
// phái dùng loại binh khí này
const SECT_OF = {
  jian: 'jian',
  qiang: 'qiang',
  anqi: 'anqi',
  dao: 'dao',
  fist: 'quan',
  shan: 'yao',
};
// đồ Hoàng kim trong save cũ (chỉ số cố định, loại đồ cấp thấp): làm lại theo cấp rơi của nó, giữ cường hóa/khóa
export function upgradeUnique(it) {
  if (!it || it.rarity !== 3 || it.uv === UNIQUE_V) return it;
  const U = UNIQUES.find((u) => u.name === it.name);
  if (!U) return it;
  const n = makeUnique(U, Math.max(it.level || 1, BASES[U.base].lvl));
  n.id = it.id;
  if (it.plus) n.plus = it.plus;
  if (it.lock) n.lock = it.lock;
  if (it.lockWhy) n.lockWhy = it.lockWhy;
  return n;
}
// a new item of a level: rarity 0 plain, 1 magic, 2 rare, 3 unique; base picked from those of that level or below
// kind: nếu là binh khí thì chỉ lấy loại binh khí này (binh khí rơi đúng phái người chơi)
export function makeItem(level, { rarity = null, base = null, find = 0, kind = null, q = 1 } = {}) {
  const okBase = (k) => !kind || BASES[k].slot !== 'weapon' || BASES[k].kind === kind;
  if (rarity == null) {
    // (12/12: giảm tỉ lệ gốc để Tầm Bảo đáng giá: Hoàng kim 2→1%, Bộ 2,5→1,5%, Vàng 5,5→4%, Lam 28→22%)
    const r = (Math.random() * 100) / (1 + find / 100);
    // (16/12, 4c đồ khan hiếm: Hoàng kim 0,3% · Bộ 0,7% · Vàng 4% · Lam 20% · Trắng 75%)
    rarity = r < 0.3 ? 3 : r < 1 && (kind || level >= 10) ? 4 : r < 5 ? 2 : r < 25 ? 1 : 0;
  }
  if (rarity === 4) {
    // đồ bộ: 45% bộ chung (đủ cấp rơi), còn lại bộ môn phái
    const any = Object.keys(SETS).filter((k) => SETS[k].any && SETS[k].min <= level),
      cls = SECT_OF[kind],
      id = any.length && (!cls || Math.random() < 0.45) ? pick(any) : cls;
    const it = id && makeSetItem(id, level, null, kind, q);
    if (it) return it;
    rarity = 2;
  }
  if (rarity === 3) {
    // (đồ Hoàng kim cấp cao chỉ rơi khi đủ cấp)
    const u = UNIQUES.filter((x) => okBase(x.base) && BASES[x.base].lvl <= level + 1);
    if (u.length) return makeUnique(pick(u), level);
    rarity = 2;
  }
  const keys = Object.keys(BASES).filter(
    (k) =>
      BASES[k].slot !== 'pet' &&
      BASES[k].lvl <= level + 1 &&
      (rarity > 0 || !BASES[k].noplain) &&
      okBase(k),
  );
  const bk = base || pick(keys),
    B = BASES[bk],
    it = { base: bk, rarity, mods: {}, level };
  if (q > 1 && rarity > 0) it.q = q;
  // số dòng: Lam 1–2, Vàng 3–6 (map cao / tinh anh / thủ lĩnh dễ ra nhiều dòng hơn)
  const n = rarity === 1 ? ri(1, 2) : rarity === 2 ? lineCount(3, level, q) : 0,
    pool = AFFIX.filter(
      (a) => a.slots.includes(B.slot) && (!a.kinds || !B.kind || a.kinds.includes(B.kind)),
    ),
    used = new Set();
  let pre = null,
    suf = null;
  for (let i = 0; i < n && pool.length > used.size; i++) {
    let a;
    do a = pick(pool);
    while (used.has(a.id));
    used.add(a.id);
    if (a.rare && Math.random() > a.rare) {
      used.delete(a.id);
      if (used.size >= pool.length - 1) break;
      i--;
      continue;
    } // (some affixes seldom roll)
    const v = Math.round(
      (a.r[0] + Math.random() * (a.r[1] - a.r[0])) *
        (a.flat ? 1 : (1 + level * 0.08) * q) *
        (rarity === 2 ? 1.1 : 1),
    );
    it.mods[a.stat] = (it.mods[a.stat] || 0) + v;
    if (a.pre && !pre) pre = a.name;
    else if (!a.pre && !suf) suf = a.name;
  }
  // đặc hiệu: đồ Vàng 35%, Lam 8% có thêm 1 dòng kích hoạt (không lớn theo cấp)
  const pp = PROCS.filter((a) => a.slots.includes(B.slot));
  if (
    pp.length &&
    Object.keys(it.mods).length < MAX_LINES &&
    Math.random() < (rarity === 2 ? 0.35 : rarity === 1 ? 0.08 : 0)
  ) {
    const a = pick(pp);
    it.mods[a.stat] = ri(a.r[0], a.r[1]);
    if (!suf) suf = a.name;
  }
  it.name =
    rarity === 2
      ? [pick(RARE_A), pick(RARE_A), pick(RARE_B[B.slot] || ['Khí'])].join(' ')
      : (pre ? pre + ' ' : '') + B.name + (suf ? ' · ' + suf : '');
  if (rarity === 2) it.sub = B.name;
  if (B.look)
    it.dye =
      rarity === 0
        ? Math.random() < 0.5
          ? [0, 0, 1]
          : [1, pick(DYE_HUES), 0.5]
        : Math.random() < 0.15
          ? [2, 0, 1]
          : [1, pick(DYE_HUES), 0.9 + rarity * 0.1];
  return finish(it);
}
function finish(it) {
  const B = BASES[it.base];
  it.id = uid++;
  it.slot = B.slot;
  it.kind = B.kind;
  it.icon = B.icon;
  it.look = B.look;
  upgradeHoles(it);
  const k = RARITY_BASE[it.rarity || 0] * (1 + Math.max(0, (it.level || 1) - B.lvl - 1) * 0.07); // found deeper, made better
  if (B.dmg && !it.dmg) it.dmg = [Math.round(B.dmg[0] * k), Math.round(B.dmg[1] * k)];
  if (B.def && !it.def)
    it.def = Math.round(ri(B.def[0], B.def[1]) * k) + (it.rarity ? it.rarity * 2 : 0);
  return it;
}
export const potion = (kind, n = 1) => ({
  id: uid++,
  potion: kind,
  n,
  name: POTIONS[kind].name,
  icon: POTIONS[kind].icon,
  rarity: 0,
});
export function value(it) {
  if (it.potion) return POTIONS[it.potion].value * (it.n || 1);
  if (it.pet) return Math.round((40 + (it.level || 1) * 8) * (1 + it.rarity * 2.5));
  return Math.round(
    (10 + (it.level || 1) * 4) * (1 + it.rarity * 1.5 + Object.keys(it.mods || {}).length * 0.4),
  );
}

// everything worn added up: stats, damage, defence, and the rest
// plus: cấp cường hóa từng ô ({ weapon: 5, ring2: 3, … })
// ---- 4b (16/12): đồ yếu đi theo cấp nhân vật. Hệ số = min(1, cấp nhân vật ÷ cấp món đồ), không sàn.
// Áp cho mọi thứ của món: sát thương, phòng thủ, dòng chỉ số, dòng gốc, ngọc khảm, cường hóa, hiệu ứng bộ.
// Linh thú không bị áp.
export const itemLevel = (it) => Math.max(1, it.level || BASES[it.base]?.lvl || 1);
export const scaleOf = (it, plvl) =>
  !it || it.pet || plvl == null ? 1 : Math.min(1, Math.max(1, plvl) / itemLevel(it));
export function totals(equip, plus = {}, plvl = null) {
  const t = {
    str: 0,
    dex: 0,
    vit: 0,
    ene: 0,
    life: 0,
    mana: 0,
    dmgPct: 0,
    fire: 0,
    leech: 0,
    aspd: 0,
    defPct: 0,
    move: 0,
    regen: 0,
    find: 0,
    def: 0,
  };
  for (const [slot, it] of Object.entries(equip))
    if (it) {
      const p = plus[slot] || 0,
        f = scaleOf(it, plvl),
        // nhẫn / ngọc bội (không có sát thương, phòng thủ): cường hóa tăng các dòng chỉ số, một nửa mức
        jm = (!it.def && !it.dmg && p ? 1 + plusBonus(p) / 200 : 1) * f;
      for (const [k, v] of Object.entries(it.mods || {})) t[k] = (t[k] || 0) + v * jm;
      // dòng gốc của loại đồ (dòng đồ thứ hai, nhẫn/ngọc bội)
      for (const [k, v] of Object.entries(BASES[it.base]?.imp || {})) t[k] = (t[k] || 0) + v * jm;
      if (it.def) t.def += it.def * plusMul(p) * f * (1 + ((it.mods.defPct || 0) * f) / 100);
    }
  t.def = Math.round(t.def);
  // hiệu ứng bộ: mặc đủ 2 / 4 món cùng bộ
  // (hiệu ứng bộ bị áp theo hệ số trung bình các món cùng bộ đang mặc)
  for (const [cls, n] of Object.entries(setCount(equip))) {
    const ws = Object.values(equip).filter((e) => e && e.set === cls),
      f = ws.reduce((s, e) => s + scaleOf(e, plvl), 0) / Math.max(1, ws.length);
    for (const [need, mods] of Object.entries(SETS[cls].bonus))
      if (n >= +need) for (const [k, v] of Object.entries(mods)) t[k] = (t[k] || 0) + v * f;
  }
  return t;
}
// số món mỗi bộ đang mặc
export function setCount(equip) {
  const n = {},
    seen = new Set();
  for (const it of Object.values(equip || {}))
    if (it && it.set && SETS[it.set]) {
      const key = it.set + ':' + pieceOf(it);
      if (seen.has(key)) continue; // (hai món y hệt nhau chỉ tính một)
      seen.add(key);
      n[it.set] = (n[it.set] || 0) + 1;
    }
  return n;
}
// món đồ bộ này là món thứ mấy trong bộ (đồ cũ chưa có `piece`: dò theo tên)
export function pieceOf(it) {
  if (it.piece != null && it.piece >= 0) return it.piece;
  const S = SETS[it.set];
  return S ? S.pieces.findIndex((p) => p.name === it.name || it.name.startsWith(p.name + ' ')) : -1;
}
// the tooltip: name in its colour, kind, damage or defence, affixes, value
export function describe(
  it,
  { price = null, compare = null, equip = null, plus = 0, plvl = null } = {},
) {
  if (it.potion)
    return `<div class="nm c0">${it.name}${it.n > 1 ? ' ×' + it.n : ''}</div><div class="ty">${it.potion === 'tp' ? 'Bấm T để dùng: về Long Môn Khách Điếm' : 'Thắt lưng hết bình sẽ tự lấy trong túi ra'}</div>${price != null ? `<div class="cg">${price} lượng</div>` : ''}`;
  if (it.pet) {
    const K = PET_KINDS[it.pet];
    const r = [
      `<div class="nm c${it.rarity}">${it.name}</div>`,
      `<div class="ty">Linh thú · ${K.role} · phẩm ${PET_TIER[it.rarity]} · Cấp ${it.level}</div>`,
    ];
    for (const [k, v] of Object.entries(it.mods || {}))
      r.push(`<div class="af">${(STATS[k] || k).replace('{v}', v)}</div>`);
    r.push(
      `<div class="cg">Đi theo, hút về mọi món trong ${petRange(it)} m quanh chủ (theo cài đặt Nhặt những gì). Chủ không tự nhặt nữa</div>`,
    );
    if (compare) r.push(`<div class="hint">${compare}</div>`);
    if (price != null) r.push(`<div class="cg">${price} lượng</div>`);
    return r.join('');
  }
  const B = BASES[it.base],
    rows = [`<div class="nm c${it.rarity}">${plus ? `+${plus} ` : ''}${it.name}</div>`];
  if (it.sub) rows.push(`<div class="ty">${it.sub}</div>`);
  if (it.q > 1)
    rows.push(
      `<div class="cg">${it.q >= SRC_Q.boss ? 'Đồ thủ lĩnh' : 'Đồ tinh anh'}: dòng chỉ số +${Math.round((it.q - 1) * 100)}%</div>`,
    );
  const f = scaleOf(it, plvl),
    sv = (v) => (f < 1 && typeof v === 'number' ? +(v * f).toFixed(v * f < 10 ? 1 : 0) : v);
  rows.push(
    `<div class="ty">${SLOTS[it.slot]}${it.kind ? ' · ' + B.name : ''} · Cấp đồ ${itemLevel(it)}</div>`,
  );
  if (f < 1)
    rows.push(
      `<div class="dn">Áp chế ${Math.round(f * 100)}%: nhân vật cấp ${plvl} chỉ phát huy ${Math.round(f * 100)}% món cấp ${itemLevel(it)} (cả ngọc, cường hóa, đồ bộ)</div>`,
    );
  const m = plusMul(plus) * f,
    up = plus ? ` <span class="cg">(ô +${plus}: +${plusBonus(plus)}%)</span>` : '';
  if (plus && !it.dmg && !it.def)
    rows.push(`<div class="cg">Ô +${plus}: các dòng chỉ số +${plusBonus(plus) / 2}%</div>`);
  if (it.dmg)
    rows.push(
      `<div>Sát thương ${Math.round(it.dmg[0] * m)}–${Math.round(it.dmg[1] * m)}${up}</div>`,
    );
  if (it.def) rows.push(`<div>Phòng thủ ${Math.round(it.def * m)}${up}</div>`);
  for (const [k, v] of Object.entries(B.imp || {}))
    rows.push(
      `<div class="imp">${(STATS[k] || k).replace('{v}', sv(v))}${f < 1 ? ` <span class="sdim">(gốc ${v})</span>` : ''}</div>`,
    );
  for (const [k, v] of Object.entries(it.mods || {}))
    rows.push(
      `<div class="${PROC_SET.has(k) ? 'pr' : 'af'}">${(STATS[k] || k).replace('{v}', sv(v))}${f < 1 ? ` <span class="sdim">(gốc ${v})</span>` : ''}</div>`,
    );
  // lỗ ngọc trên món đồ
  if (it.holes && it.holes.length)
    rows.push(
      `<div class="gtip">${it.holes
        .map((id) =>
          id
            ? `<div><b style="color:${gemCss(id)}">◆</b> ${gemName(id)}: <span class="cg">${gemText(id)}</span></div>`
            : '<div class="sdim">◇ Lỗ ngọc trống</div>',
        )
        .join('')}</div>`,
    );
  const S = it.set && SETS[it.set];
  if (S) {
    const worn = equip ? Object.values(equip).filter((e) => e && e.set === it.set) : [],
      has = new Set(worn.map(pieceOf)),
      n = has.size;
    rows.push(`<div class="c4">Bộ ${S.name} (${n}/${S.pieces.length})</div>`);
    // tên các món gọn trên 2 dòng
    rows.push(
      `<div class="sset">${S.pieces
        .map(
          (p, i) =>
            `<span class="${has.has(i) ? 'c4' : 'sdim'}">${p.wpn ? p.name + ' (binh khí)' : p.name}</span>`,
        )
        .join(' · ')}</div>`,
    );
    for (const [need, mods] of Object.entries(S.bonus))
      rows.push(
        `<div class="${n >= +need ? 'c4' : 'sdim'}">${n >= +need ? '✦' : '🔒'} ${need} món: ${Object.entries(
          mods,
        )
          .map(([k, v]) => (STATS[k] || k).replace('{v}', v))
          .join(', ')}</div>`,
      );
  }
  if (price != null) rows.push(`<div class="cg">${price} lượng</div>`);
  if (compare) rows.push(`<div class="hint">${compare}</div>`);
  return rows.join('');
}
// what drops when something dies
export function rollDrops(
  level,
  { boss = false, champion = false, find = 0, chest = 0, kind = null },
) {
  const out = [];
  if (chest) {
    // a chest: gold, a potion, and one to five things, the boss's chest the better
    out.push({ gold: Math.round((10 + level * 8) * (0.7 + Math.random()) * chest) });
    const m0 = matDrop({ chest, level });
    if (m0) out.push({ mat: m0 });
    if (Math.random() < 0.6) out.push({ item: potion(Math.random() < 0.6 ? 'hp' : 'mp') });
    // (4c: rương thủ lĩnh 1–2 món, rương thường 0–1 món)
    const n = chest === 2 ? 1 + Math.floor(Math.random() * 2) : Math.random() < 0.6 ? 1 : 0;
    for (let i = 0; i < n; i++)
      out.push({
        item: makeItem(level + (chest === 2 ? 1 : 0), {
          q: chest === 2 ? SRC_Q.boss : 1,
          rarity: chest === 2 && i === 0 ? (Math.random() < 0.2 ? 3 : 2) : null,
          find: find + (chest === 2 ? 60 : 20),
          kind,
        }),
      });
    return out;
  }
  if (Math.random() < 0.55 || boss)
    out.push({
      gold: Math.round((4 + level * 4) * (0.6 + Math.random()) * (boss ? 12 : champion ? 3 : 1)),
    });
  const m1 = matDrop({ boss, champion, level });
  if (m1) out.push({ mat: m1 });
  const pet = petDrop({ boss, champion, level });
  if (pet) out.push({ item: pet });
  if (Math.random() < (boss ? 1 : 0.14))
    out.push({ item: potion(Math.random() < 0.6 ? 'hp' : 'mp') });
  if (Math.random() < 0.025) out.push({ item: potion('tp') });
  // số món rơi (16/12, 4c đồ khan hiếm, ~10 món/giờ treo máy): quái thường 1,1% (trần 3%),
  // tinh anh 6% ra 1 món, thủ lĩnh 1–2 món (25% Hoàng kim, 10% đồ Bộ). Tầm Bảo chủ yếu tăng phẩm,
  // số món tối đa ×1,5
  const more = Math.min(1.5, 1 + find / 400),
    extra = (p) => (Math.random() < p ? 1 : 0);
  const n = boss
    ? 1 + extra(0.25 * more)
    : champion
      ? extra(0.06 * more)
      : extra(Math.min(0.03, 0.011 * more));
  const bossR = () => {
    const r = Math.random();
    return r < 0.25 ? 3 : r < 0.35 ? 4 : 2;
  };
  for (let i = 0; i < n; i++)
    out.push({
      item: makeItem(level, {
        q: boss ? SRC_Q.boss : champion ? SRC_Q.champion : 1,
        rarity:
          boss && i === 0
            ? bossR()
            : champion && i === 0
              ? Math.max(1, Math.random() < 0.3 ? 2 : 1)
              : null,
        find,
        kind,
      }),
    });
  return out;
}
