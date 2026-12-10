// Items: making them (rarity, affixes, names, dye), what they add up to on a character, what they are worth, and how
// they read in a tooltip.
import { BASES, AFFIX, STATS, RARE_A, RARE_B, UNIQUES, POTIONS, SLOTS } from './data/items.js';

// % cộng thêm ở +n (cường hóa): mỗi cấp +6%, từ +10 thêm +6%/cấp → +15 = +120%
export const plusBonus = (n) => (n || 0) * 6 + Math.max(0, (n || 0) - 9) * 6;
export const plusMul = (n) => 1 + plusBonus(n) / 100;
export const plusName = (it) => (it.plus ? `+${it.plus} ` : '') + it.name;
// Huyền Thiết (nguyên liệu cường hóa) rơi từ quái/rương
export function matDrop({ boss = false, champion = false, chest = 0, level = 1 }) {
  const lv = 1 + Math.floor(level / 10);
  if (chest) return chest === 2 ? 3 + lv : Math.random() < 0.6 ? lv : 0;
  if (boss) return 5 + lv * 2;
  if (champion) return Math.random() < 0.6 ? lv : 0;
  return Math.random() < 0.06 ? 1 : 0;
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const DYE_HUES = [0, 0.05, 0.1, 0.14, 0.33, 0.5, 0.6, 0.66, 0.78, 0.9];
let uid = 1;

// a new item of a level: rarity 0 plain, 1 magic, 2 rare, 3 unique; base picked from those of that level or below
// kind: nếu là binh khí thì chỉ lấy loại binh khí này (binh khí rơi đúng phái người chơi)
export function makeItem(level, { rarity = null, base = null, find = 0, kind = null } = {}) {
  const okBase = (k) => !kind || BASES[k].slot !== 'weapon' || BASES[k].kind === kind;
  if (rarity == null) {
    const r = (Math.random() * 100) / (1 + find / 100);
    rarity = r < 2 ? 3 : r < 10 ? 2 : r < 38 ? 1 : 0;
  }
  if (rarity === 3) {
    const u = UNIQUES.filter((x) => BASES[x.base].lvl <= level + 4 && okBase(x.base));
    if (u.length) {
      const U = pick(u);
      return finish({
        base: U.base,
        rarity: 3,
        name: U.name,
        mods: { ...U.mods },
        dye: U.dye,
        level,
      });
    }
    rarity = 2;
  }
  const keys = Object.keys(BASES).filter(
    (k) => BASES[k].lvl <= level + 1 && (rarity > 0 || !BASES[k].noplain) && okBase(k),
  );
  const bk = base || pick(keys),
    B = BASES[bk],
    it = { base: bk, rarity, mods: {}, level };
  const n = rarity === 1 ? ri(1, 2) : rarity === 2 ? ri(3, 4) : 0,
    pool = AFFIX.filter((a) => a.slots.includes(B.slot)),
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
      (a.r[0] + Math.random() * (a.r[1] - a.r[0])) * (a.flat ? 1 : 1 + level * 0.08),
    );
    it.mods[a.stat] = (it.mods[a.stat] || 0) + v;
    if (a.pre && !pre) pre = a.name;
    else if (!a.pre && !suf) suf = a.name;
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
  const k =
    (1 + (it.rarity >= 2 ? 0.15 : 0)) * (1 + Math.max(0, (it.level || 1) - B.lvl - 1) * 0.07); // found deeper, made better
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
  return Math.round(
    (10 + (it.level || 1) * 4) * (1 + it.rarity * 1.5 + Object.keys(it.mods || {}).length * 0.4),
  );
}

// everything worn added up: stats, damage, defence, and the rest
export function totals(equip) {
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
  for (const it of Object.values(equip))
    if (it) {
      for (const [k, v] of Object.entries(it.mods || {})) t[k] = (t[k] || 0) + v;
      if (it.def) t.def += it.def * plusMul(it.plus) * (1 + (it.mods.defPct || 0) / 100);
    }
  t.def = Math.round(t.def);
  return t;
}
// the tooltip: name in its colour, kind, damage or defence, affixes, value
export function describe(it, { price = null, compare = null } = {}) {
  if (it.potion)
    return `<div class="nm c0">${it.name}${it.n > 1 ? ' ×' + it.n : ''}</div><div class="ty">${it.potion === 'tp' ? 'Bấm T để dùng: về Long Môn Khách Điếm' : 'Thắt lưng hết bình sẽ tự lấy trong túi ra'}</div>${price != null ? `<div class="cg">${price} lượng</div>` : ''}`;
  const B = BASES[it.base],
    rows = [`<div class="nm c${it.rarity}">${plusName(it)}</div>`];
  if (it.sub) rows.push(`<div class="ty">${it.sub}</div>`);
  rows.push(
    `<div class="ty">${SLOTS[it.slot]}${it.kind ? ' · ' + B.name : ''} · Cần cấp ${Math.max(1, B.lvl)}</div>`,
  );
  const m = plusMul(it.plus),
    up = it.plus ? ` <span class="cg">(+${plusBonus(it.plus)}%)</span>` : '';
  if (it.dmg)
    rows.push(
      `<div>Sát thương ${Math.round(it.dmg[0] * m)}–${Math.round(it.dmg[1] * m)}${up}</div>`,
    );
  if (it.def) rows.push(`<div>Phòng thủ ${Math.round(it.def * m)}${up}</div>`);
  for (const [k, v] of Object.entries(it.mods || {}))
    rows.push(`<div class="af">${(STATS[k] || k).replace('{v}', v)}</div>`);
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
    const n = chest === 2 ? 3 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++)
      out.push({
        item: makeItem(level + (chest === 2 ? 1 : 0), {
          rarity: chest === 2 && i === 0 ? (Math.random() < 0.4 ? 3 : 2) : null,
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
  if (Math.random() < (boss ? 1 : 0.14))
    out.push({ item: potion(Math.random() < 0.6 ? 'hp' : 'mp') });
  if (Math.random() < 0.025) out.push({ item: potion('tp') });
  const n = boss ? 4 : champion ? (Math.random() < 0.7 ? 2 : 1) : Math.random() < 0.16 ? 1 : 0;
  for (let i = 0; i < n; i++)
    out.push({
      item: makeItem(level, {
        rarity:
          boss && i === 0
            ? 3
            : boss && i === 1
              ? 2
              : champion && i === 0
                ? Math.max(1, Math.random() < 0.3 ? 2 : 1)
                : null,
        find,
        kind,
      }),
    });
  return out;
}
