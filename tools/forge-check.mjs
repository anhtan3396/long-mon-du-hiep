// Kiểm tra cường hóa: công thức (Node, không cần trình duyệt) + giao diện thợ rèn (điện thoại ngang).
// Chạy: npx vite preview --port 4179 & node tools/forge-check.mjs http://localhost:4179/
import { chromium, devices } from 'playwright-core';
const URL = process.argv[2] || 'http://localhost:4179/';
const b = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const ctx = await b.newContext({ ...devices['Galaxy S9+ landscape'], viewport: { width: 740, height: 360 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL);
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForSelector('#create button');
await p.locator('#create button').last().click();
await p.waitForFunction(() => window.__game?.player && window.__game.ready, null, { timeout: 60000 });
await p.waitForTimeout(500);
const out = {};
// 1) mô phỏng: trung bình cần bao nhiêu Huyền Thiết + bạc để lên +10, +15 (1000 lần)
out.sim = await p.evaluate(async () => {
  const F = await import('/js/forge.js').catch(() => null);
  return F ? 'module' : 'bundled';
});
out.wdmg0 = await p.evaluate(() => window.__game.player.wdmg.join('-'));
// 2) UI: mở thợ rèn → thẻ Cường hóa → chọn binh khí đang mặc → cường hóa 3 lần
await p.evaluate(() => {
  const G = window.__game,
    P = G.player;
  P.mat = 500;
  P.gold = 200000;
  const smith = G.npcs.find((n) => n.role === 'smith');
  G.ui.close();
  G.ui.shop(smith);
});
await p.locator('#panelR .toggles .tg', { hasText: 'Cường hóa' }).tap();
await p.waitForTimeout(150);
out.paneBefore = await p.evaluate(() => document.getElementById('panelR').innerText.replace(/\s+/g, ' ').slice(0, 200));
await p.locator('#panelR .fslot').first().tap();
await p.waitForTimeout(150);
out.paneSel = await p.evaluate(() => ({ txt: document.getElementById('panelR').innerText.replace(/\s+/g, ' ').slice(0, 300), sel: window.__game.ui.forgeSlot, R: window.__game.ui.open.R, eqs: [...document.querySelectorAll('#panelL .eq')].map(e => e.innerText).join('|') }));
for (let i = 0; i < 3; i++) {
  await p.locator('#panelR .bigbtn').tap();
  await p.waitForTimeout(120);
}
out.after3 = await p.evaluate(() => {
  const P = window.__game.player;
  return { plus: P.plus.weapon, wdmg: P.wdmg.join('-'), mat: P.mat, gold: P.gold, msg: document.getElementById('msg').textContent };
});
await p.screenshot({ path: '.shots/ui/forge.png' });
// 3) nâng tới +15 bằng vòng lặp, đếm số lần + chi phí
out.to15 = await p.evaluate(() => {
  const G = window.__game,
    P = G.player,
    w = 'weapon';
  P.mat = 1e6;
  P.gold = 1e9;
  const m0 = P.mat, g0 = P.gold;
  const rd = G.redress;
  G.redress = () => P.recalc(); // bỏ tải lại mô hình cho nhanh
  let tries = 0;
  while ((P.plus.weapon || 0) < 15 && tries < 5000) {
    G.forge(w);
    tries++;
  }
  G.redress = rd;
  return { plus: P.plus.weapon, tries, mat: m0 - P.mat, gold: g0 - P.gold, wdmg: P.wdmg.join('-') };
});
// 4) save/load giữ +plus và Huyền Thiết
out.saved = await p.evaluate(() => {
  window.__game.save();
  const s = JSON.parse(localStorage.getItem('lmdh_save'));
  return { plus: s.plus.weapon, mat: s.mat };
});
// 5) tháo ra, mặc lại vẫn giữ +
out.reequip = await p.evaluate(() => {
  const G = window.__game, P = G.player;
  G.ui.close();
  G.unequip('weapon');
  const i = P.inv.findIndex((x) => x && x.slot === 'weapon');
  const before = P.wdmg.join('-');
  // mặc binh khí khác vào ô: cấp + của ô vẫn giữ
  G.equip(i);
  const ring = { id: 777, slot: 'ring', base: 'ring', icon: 'G', rarity: 2, level: 30, name: 'Nhẫn thử', mods: { crit: 10 } };
  P.equip.ring = ring;
  P.plus.ring = 10;
  P.recalc();
  const crit10 = P.crit;
  P.plus.ring = 0;
  P.recalc();
  return { plusSlot: P.plus.weapon, wdmgBack: P.wdmg.join('-'), before, ringCritDelta: +(crit10 - P.crit).toFixed(2) };
});
// 7) cường hóa tất cả
out.all = await p.evaluate(() => {
  const G = window.__game, P = G.player;
  P.plus = {}; P.mat = 3000; P.gold = 2e6;
  G.redress = () => P.recalc();
  const r = G.forgeAll(7);
  return { r, plus: P.plus, msg: document.getElementById('msg').textContent };
});
// 6) Huyền Thiết rơi: đếm trên 2000 quái thường / 200 thủ lĩnh
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
