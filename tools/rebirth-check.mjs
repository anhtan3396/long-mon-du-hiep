// Kiểm tra chuyển sinh: chưa đủ điều kiện, đủ điều kiện (bấm 2 lần), chỉ số sau chuyển, lưu/đọc, điểm võ học không cày lại.
// Chạy: npx vite preview --port 4179 & node tools/rebirth-check.mjs http://localhost:4179/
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
const snap = () => p.evaluate(() => { const P = window.__game.player; return { lvl: P.level, pts: P.points, sp: P.spoints, rb: P.rebirth || 0, peak: P.peak || 0, life: P.maxLife, dmgPct: P.t.dmgPct, gold: P.gold, alloc: { ...P.alloc } }; });
// chưa đủ: không có nút
await p.locator('#sys button[data-k="C"]').tap();
await p.waitForTimeout(150);
out.noBtn = await p.locator('#panelR .rb .bigbtn').count();
// đủ: lên cấp 40, cộng điểm, có bạc
await p.evaluate(() => {
  const G = window.__game, P = G.player;
  while (P.level < 40) P.gainXp(require0(P));
  function require0() { return 1e9 > 0 ? Math.round(80 * Math.pow(P.level, 1.6)) : 0; }
  P.alloc.str += 50; P.points -= 50; P.recalc();
  P.gold = 20000;
  G.ui.render();
});
out.before = await snap();
await p.locator('#panelR .rb .bigbtn').tap();
await p.waitForTimeout(120);
out.armText = await p.locator('#panelR .rb .bigbtn').innerText();
out.stillLvl = (await snap()).lvl;
await p.screenshot({ path: '.shots/ui/rebirth.png' });
await p.locator('#panelR .rb .bigbtn').tap();
await p.waitForTimeout(200);
out.after = await snap();
out.panel = await p.evaluate(() => document.getElementById('panelR').innerText.replace(/\s+/g, ' ').slice(0, 200));
// lên lại tới 10: không được thêm điểm võ học
await p.evaluate(() => { const P = window.__game.player; while (P.level < 10) P.gainXp(Math.round(80 * Math.pow(P.level, 1.6))); });
out.lvl10 = await snap();
out.saved = await p.evaluate(() => { window.__game.save(); const s = JSON.parse(localStorage.getItem('lmdh_save')); return { rb: s.rebirth, peak: s.peak, lvl: s.level }; });
await p.reload();
await p.waitForSelector('#create button');
await p.locator('#create button').first().click();
await p.waitForFunction(() => window.__game?.player && window.__game.ready, null, { timeout: 60000 });
out.reload = await snap();
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
