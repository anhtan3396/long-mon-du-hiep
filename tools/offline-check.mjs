// Kiểm tra thưởng vắng mặt: tạo nhân vật, lùi mốc lưu (at) về quá khứ, vào lại → bảng thưởng hiện, bấm Nhận → cộng XP/bạc.
// Chạy: npx vite preview --port 4179 & node tools/offline-check.mjs http://localhost:4179/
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
const ready = () =>
  p.waitForFunction(() => window.__game?.player && !document.getElementById('hud').hidden && window.__game.ready, null, { timeout: 60000 });
await p.goto(URL);
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForSelector('#create button');
await p.locator('#create button').last().click();
await ready();
const out = {};
out.freshPanel = await p.evaluate(() => window.__game.ui.open.R);
// lùi mốc lưu
const back = async (hours, extra = {}) => {
  await p.evaluate(({ hours, extra }) => {
    window.__game.save();
    const s = JSON.parse(localStorage.getItem('lmdh_save'));
    Object.assign(s, extra);
    s.at = Date.now() - hours * 3600e3;
    localStorage.setItem('lmdh_save', JSON.stringify(s));
    window.__lmdhNoSave = true;
  }, { hours, extra });
  // chặn game tự lưu đè trước khi reload
  await p.evaluate(() => (window.__game.save = () => {}));
  await p.reload();
  await p.waitForSelector('#create button');
  await p.locator('#create button').first().click();
  await ready();
  await p.waitForTimeout(300);
};
for (const [h, extra] of [
  [0.02, {}],
  [3, {}],
  [20, {}],
  [3, { offline: { xp: 50, gold: 10, lvl: 1 } }],
]) {
  await back(h, extra);
  const r = await p.evaluate(() => {
    const G = window.__game;
    return { panel: G.ui.open.R, pending: G.offline.pending, lvl: G.player.level, xp: G.player.xp, gold: G.player.gold, txt: document.getElementById('panelR').innerText.replace(/\s+/g, ' ').slice(0, 260) };
  });
  if (h === 3 && !extra.offline) await p.screenshot({ path: '.shots/ui/offline.png' });
  if (r.panel === 'offlinePane') {
    await p.locator('#panelR .bigbtn').tap();
    await p.waitForTimeout(200);
    r.after = await p.evaluate(() => {
      const G = window.__game;
      return { panel: G.ui.open.R, lvl: G.player.level, xp: G.player.xp, gold: G.player.gold };
    });
  }
  out['h' + h + (extra.offline ? '-rate' : '')] = r;
}
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
