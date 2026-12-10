// Trang bị theo phái, lực chiến, so sánh đồ (mũi tên ▲▼), tự cộng điểm tiềm năng.
import { CLASSES } from './data/classes.js';
import { BASES } from './data/items.js';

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

// kiểu cộng điểm đề xuất của mỗi phái (tỉ lệ str:dex:vit:ene)
export const BUILD = {
  jian: { str: 3, dex: 1, vit: 2, ene: 0 },
  qiang: { str: 3, dex: 0, vit: 2, ene: 0 },
  dao: { str: 3, dex: 0, vit: 2, ene: 0 },
  quan: { str: 3, dex: 1, vit: 2, ene: 0 },
  anqi: { str: 0, dex: 3, vit: 2, ene: 0 },
  yao: { str: 0, dex: 2, vit: 2, ene: 1 },
};
// chia `n` điểm theo tỉ lệ, bù cho chỉ số đang thiếu nhất so với tỉ lệ (cộng dồn qua nhiều lần vẫn đúng tỉ lệ)
export function autoAlloc(P, n) {
  const B = BUILD[P.cls] || { str: 2, dex: 1, vit: 2, ene: 0 },
    keys = Object.keys(B).filter((k) => B[k] > 0),
    sum = keys.reduce((s, k) => s + B[k], 0);
  for (let i = 0; i < n; i++) {
    const tot = keys.reduce((s, k) => s + P.alloc[k], 0) + 1;
    let best = keys[0],
      gap = -1e9;
    for (const k of keys) {
      const g = (tot * B[k]) / sum - P.alloc[k];
      if (g > gap) {
        gap = g;
        best = k;
      }
    }
    P.alloc[best]++;
  }
}

// lực chiến: trung bình nhân của sát thương mỗi giây và lượng máu "thật" (tính cả phòng thủ, né)
export function power(P) {
  const [a, b] = P.wdmg,
    hit = ((a + b) / 2) * P.dmgMul() + ((P.t.fire || 0) + (P.t.frostDmg || 0)) * 0.6,
    dps = hit * (1 + (Math.min(95, P.crit) / 100) * 0.8) * P.aspd,
    k = 1 - P.def / (P.def + 40 + P.level * 6),
    ehp = P.maxLife / Math.max(0.05, k) / Math.max(0.3, 1 - P.dodge / 100) / (1 - P.dr / 100);
  return Math.round(Math.sqrt(dps * ehp) * 4 + (P.t.leech || 0) * 3);
}
// lực chiến nếu mặc thêm `it` (thử mặc rồi trả lại như cũ)
export function powerWith(P, it) {
  const old = P.equip[it.slot],
    life = P.life,
    mana = P.mana;
  P.equip[it.slot] = it;
  P.recalc();
  const v = power(P);
  P.equip[it.slot] = old;
  P.recalc();
  P.life = life;
  P.mana = mana;
  return v;
}
// so với đồ đang mặc: 1 mạnh hơn, -1 yếu hơn, 0 ngang, null không so được (thuốc, không mặc được)
export function compare(P, it, base = null) {
  if (!it || it.potion || !canWield(P.cls, it)) return null;
  const cur = P.equip[it.slot];
  if (!cur) return 1;
  if (cur === it) return null;
  const now = base ?? power(P),
    v = powerWith(P, it);
  return v > now ? 1 : v < now ? -1 : 0;
}
// chi tiết chênh lệch cho tooltip
export function diffText(P, it) {
  const old = P.equip[it.slot],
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
  P.equip[it.slot] = it;
  P.recalc();
  const B = snap();
  P.equip[it.slot] = old;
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
