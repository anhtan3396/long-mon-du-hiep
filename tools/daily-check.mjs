// Kiểm tra nhiệm vụ ngày: đếm tiến độ, nhận thưởng, nhận thưởng hoàn thành, làm mới qua ngày, lưu/đọc.
// Chạy: npx vite preview --port 4179 & node tools/daily-check.mjs http://localhost:4179/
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
out.list = await p.evaluate(() => {
  const D = window.__game.daily;
  return D.list.map((q) => D.label(q));
});
// mở bảng bằng nút 📅
await p.locator('#dailybtn').tap();
await p.waitForTimeout(150);
out.pane0 = await p.evaluate(() => document.getElementById('panelR').innerText.replace(/\s+/g, ' ').slice(0, 260));
// làm xong mọi việc bằng sự kiện giả
out.done = await p.evaluate(() => {
  const G = window.__game, D = G.daily;
  for (const q of D.list) D.on(D.kind(q).ev, q.goal);
  G.ui.render();
  return { ready: D.ready(), dot: document.getElementById('dailybtn').classList.contains('dot') };
});
const before = await p.evaluate(() => { const P = window.__game.player; return { lvl: P.level, xp: P.xp, gold: P.gold, mat: P.mat || 0 }; });
for (let i = 0; i < 4; i++) {
  await p.locator('#panelR .dq .tg.on').first().tap();
  await p.waitForTimeout(100);
}
await p.screenshot({ path: '.shots/ui/daily.png' });
await p.locator('#panelR .bigbtn').tap();
await p.waitForTimeout(100);
out.after = await p.evaluate(() => { const G = window.__game, P = G.player, D = G.daily; return { lvl: P.level, xp: P.xp, gold: P.gold, mat: P.mat, bonus: D.bonus, ready: D.ready(), dot: document.getElementById('dailybtn').classList.contains('dot'), offRate: G.offline.toSave() }; });
out.before = before;
// thử nhận lại: không cho
out.again = await p.evaluate(() => { const G = window.__game, P = G.player, g0 = P.gold; G.daily.claim(0); G.daily.claimBonus(); return P.gold - g0; });
// lưu/đọc giữ trạng thái; ngày cũ thì làm mới
out.saved = await p.evaluate(() => { window.__game.save(); const s = JSON.parse(localStorage.getItem('lmdh_save')); return s.daily; });
out.newDay = await p.evaluate(() => { const D = window.__game.daily; D.load({ daily: { ...D.toSave(), day: '2000-01-01' } }); return { day: D.day, bonus: D.bonus, done: D.list.filter((q) => q.done).length, n: D.list.map((q) => q.n) }; });
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
