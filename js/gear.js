// Trang bị theo phái, lực chiến, so sánh đồ (mũi tên ▲▼), tự cộng điểm tiềm năng.
import { CLASSES } from './data/classes.js';
import { BASES } from './data/items.js';
import { setCount } from './items.js';

// mỗi phái chỉ dùng được 1 loại binh khí (Thiên Phật Tự dùng quyền sáo)
export const SECT_KIND = {
  jian: 'jian',
  qiang: 'qiang',
  anqi: 'anqi',
  dao: 'dao',
  quan: 'fist',
  yao: 'shan',
};
export const kindOf = (cls) => SECT_KIND[cls] || CLASSES[cls]?.weapon;
// món này phái `cls` có mặc được không (chỉ binh khí bị giới hạn)
export const canWield = (cls, it) =>
  !!it && !it.potion && (it.slot !== 'weapon' || it.kind === kindOf(cls));
// phái nào dùng được binh khí này
export const sectFor = (it) => {
  const k = Object.keys(SECT_KIND).find((c) => SECT_KIND[c] === it.kind);
  return k ? CLASSES[k].name : '';
};

// kiểu cộng điểm đề xuất của mỗi phái (tỉ lệ str:dex:vit:ene:luk)
export const BUILD = {
  jian: { str: 3, dex: 1, vit: 2, ene: 0, luk: 1 },
  qiang: { str: 3, dex: 0, vit: 2, ene: 0, luk: 1 },
  dao: { str: 3, dex: 0, vit: 2, ene: 0, luk: 1 },
  quan: { str: 3, dex: 1, vit: 2, ene: 0, luk: 1 },
  anqi: { str: 0, dex: 2, vit: 2, ene: 0, luk: 2 },
  yao: { str: 0, dex: 2, vit: 2, ene: 1, luk: 1 },
};
// chia `n` điểm theo tỉ lệ, bù cho chỉ số đang thiếu nhất so với tỉ lệ (cộng dồn qua nhiều lần vẫn đúng tỉ lệ)
export function autoAlloc(P, n) {
  const B = BUILD[P.cls] || { str: 2, dex: 1, vit: 2, ene: 0 },
    keys = Object.keys(B).filter((k) => B[k] > 0),
    sum = keys.reduce((s, k) => s + B[k], 0);
  for (let i = 0; i < n; i++) {
    const tot = keys.reduce((s, k) => s + (P.alloc[k] || 0), 0) + 1;
    let best = keys[0],
      gap = -1e9;
    for (const k of keys) {
      const g = (tot * B[k]) / sum - (P.alloc[k] || 0);
      if (g > gap) {
        gap = g;
        best = k;
      }
    }
    P.alloc[best] = (P.alloc[best] || 0) + 1;
  }
}

// lực chiến: trung bình nhân của sát thương mỗi giây và lượng máu "thật" (tính cả phòng thủ, né).
// Tính cả những dòng phụ thuộc lối đánh của phái: tầng võ học, độc (U Minh), thiêu đốt (Bạo Long), linh thú (Thiên Phật),
// hút máu, hồi nội lực — để mũi tên ▲▼ và "Mặc đồ tốt nhất" chọn đúng cho từng phái.
const SUMMON = new Set(['yao']),
  POISON = new Set(['anqi']),
  BURN = new Set(['qiang']);
export function power(P) {
  const [a, b] = P.wdmg,
    t = P.t,
    hit = ((a + b) / 2) * P.dmgMul() + ((t.fire || 0) + (t.frostDmg || 0)) * 0.6;
  let dps = hit * (1 + (Math.min(95, P.crit) / 100) * (0.8 + (t.critDmg || 0) / 100)) * P.aspd;
  dps *= 1 + Math.min(40, t.cdr || 0) * 0.012; // giảm hồi chiêu
  dps *= 1 + Math.min(15, t.costCut || 0) * 0.006;
  // mỗi tầng võ học ≈ +8% uy lực chiêu
  dps *= 1 + Math.floor(t.allSkills || 0) * 0.08;
  if (POISON.has(P.cls)) dps *= 1 + (t.poisonPct || 0) / 200;
  if (BURN.has(P.cls)) dps *= 1 + (t.burnPct || 0) / 300;
  if (SUMMON.has(P.cls)) dps *= 1 + (t.summonPct || 0) / 150;
  dps *= 1 + Math.min(4, t.manaRegen || 0) * 0.02;
  dps *= 1 + Math.min(60, t.pierce || 0) * 0.002 + Math.min(10, t.manaLeech || 0) * 0.01;
  // đặc hiệu (ước lượng theo xác suất kích hoạt)
  dps *=
    1 +
    ((t.chainPct || 0) * 1.0 +
      (t.echoPct || 0) * 0.6 +
      (t.execPct || 0) * 0.2 +
      (t.bossPct || 0) * 0.15 +
      (t.freeCast || 0) * 0.4 +
      (t.corpseBlast || 0) * 0.3) /
      100;
  const k = 1 - P.def / (P.def + 40 + P.level * 6),
    ehp =
      (P.maxLife / Math.max(0.05, k) / Math.max(0.3, 1 - P.dodge / 100) / (1 - P.dr / 100)) *
      (1 + Math.min(40, P.block || 0) / 100) *
      (1 +
        Math.min(20, t.leech || 0) * 0.02 +
        Math.min(10, t.regen || 0) * 0.01 +
        Math.min(5, t.killHeal || 0) * 0.03 +
        Math.min(60, t.thorns || 0) * 0.002 +
        Math.min(60, t.guardPct || 0) * 0.004 +
        Math.min(30, t.novaPct || 0) * 0.005 +
        Math.min(10, t.dodgeMana || 0) * 0.003);
  return Math.round(Math.sqrt(dps * ehp) * 4);
}
// điểm để chọn đồ: lực chiến, cộng thêm khi bật "Ưu tiên đồ bộ" (gom càng nhiều món cùng bộ càng được cộng nhiều:
// 2 món +5%, 4 món +19%, 6 món +43%, 10 món +120%) → tự mặc / mặc đồ tốt nhất / mũi tên ▲▼ nghiêng về đồ bộ
export function score(P) {
  const v = power(P);
  if (!P.g?.auto?.set.preferSet) return v;
  let b = 0;
  for (const n of Object.values(setCount(P.equip))) if (n >= 2) b += 0.012 * n * n;
  return Math.round(v * (1 + b));
}
// các ô mặc được món này (nhẫn: 2 ô)
export const slotsOf = (it) => (it.slot === 'ring' ? ['ring', 'ring2'] : [it.slot]);
// mặc món này vào ô nào: ô trống trước, không thì ô mặc vào mạnh nhất (nhẫn); đang mặc rồi thì chính ô đó
export function slotFor(P, it) {
  const ss = slotsOf(it);
  const on = ss.find((s) => P.equip[s] === it);
  if (on) return on;
  const empty = ss.find((s) => !P.equip[s]);
  if (empty || ss.length === 1) return empty || ss[0];
  let best = ss[0],
    bv = -1;
  for (const s of ss) {
    const v = powerAt(P, it, s);
    if (v > bv) ((bv = v), (best = s));
  }
  return best;
}
function powerAt(P, it, s) {
  const old = P.equip[s],
    life = P.life,
    mana = P.mana;
  P.equip[s] = it;
  P.recalc();
  const v = score(P);
  P.equip[s] = old;
  P.recalc();
  P.life = life;
  P.mana = mana;
  return v;
}
// lực chiến nếu mặc thêm `it` (thử mặc rồi trả lại như cũ)
export function powerWith(P, it) {
  return powerAt(P, it, slotFor(P, it));
}
// so với đồ đang mặc: 1 mạnh hơn, -1 yếu hơn, 0 ngang, null không so được (thuốc, không mặc được)
export function compare(P, it, base = null) {
  if (!it || it.potion || !canWield(P.cls, it)) return null;
  const cur = P.equip[slotFor(P, it)];
  if (!cur) return 1;
  if (cur === it) return null;
  const now = base ?? score(P),
    v = powerWith(P, it);
  return v > now ? 1 : v < now ? -1 : 0;
}
// chi tiết chênh lệch cho tooltip
export function diffText(P, it) {
  const sl = slotFor(P, it),
    old = P.equip[sl],
    life = P.life,
    mana = P.mana,
    snap = () => {
      const [a, b] = P.wdmg;
      return {
        pw: power(P),
        dmg: ((a + b) / 2) * P.dmgMul(),
        def: P.def,
        life: P.maxLife,
      };
    },
    A = snap();
  P.equip[sl] = it;
  P.recalc();
  const B = snap();
  P.equip[sl] = old;
  P.recalc();
  P.life = life;
  P.mana = mana;
  const f = (n) => (n > 0 ? `<span class="up">+${n}</span>` : `<span class="dn">${n}</span>`),
    out = [];
  const d = Math.round(B.dmg - A.dmg),
    df = B.def - A.def,
    lf = B.life - A.life,
    pw = B.pw - A.pw;
  if (d) out.push('Sát thương ' + f(d));
  if (df) out.push('Phòng thủ ' + f(df));
  if (lf) out.push('Sinh lực ' + f(lf));
  out.push('Lực chiến ' + (pw ? f(pw) : '±0'));
  return out.join(' · ');
}
export const needLevel = (it) => Math.max(1, BASES[it.base]?.lvl || 1);
