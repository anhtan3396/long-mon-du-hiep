// Kiểm thứ bậc độ hiếm: cùng cấp đồ, sát thương binh khí kỳ vọng (gốc × (1+dmgPct)) và phòng thủ áo
// phải tăng dần trắng < lam < vàng < hoàng kim. Chạy: node tools/rarity-check.mjs
import { makeItem } from '../js/items.js';
const N = 4000;
const score = (it) =>
  it.dmg ? ((it.dmg[0] + it.dmg[1]) / 2) * (1 + (it.mods.dmgPct || 0) / 100) : it.def * (1 + (it.mods.defPct || 0) / 100);
let bad = 0;
for (const kind of ['jian', 'dao', 'qiang', 'anqi', 'fist', 'shan'])
  for (const L of [5, 15, 30, 45]) {
    const row = [];
    for (const r of [0, 1, 2, 3]) {
      let s = 0, n = 0;
      for (let i = 0; i < N; i++) {
        const it = makeItem(L, { rarity: r, kind });
        if (it.slot !== 'weapon' || it.rarity !== r) continue;
        s += score(it); n++;
      }
      row.push(n ? +(s / n).toFixed(1) : null);
    }
    const ok = row.every((v, i) => i === 0 || v == null || row[i - 1] == null || v > row[i - 1]);
    if (!ok) bad++;
    console.log(kind.padEnd(6), 'cấp', String(L).padStart(2), row.join(' < '), ok ? 'OK' : 'SAI');
  }
console.log(bad ? `SAI ${bad} dòng` : 'Thứ bậc đúng');
process.exit(bad ? 1 : 0);
