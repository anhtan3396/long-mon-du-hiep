// đo khung hình khi đông quái: sinh 40 quái quanh nhân vật, đo ms của update() và render()
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
const server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], {
  stdio: 'pipe',
});
await new Promise((ok) => server.stdout.on('data', (d) => d.toString().includes('4176') && ok()));
const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
try {
  await page.goto('http://localhost:4176/');
  await page.waitForSelector('#create button', { timeout: 60000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#create button', { timeout: 60000 });
  await page.locator('#create button').last().click();
  await page.waitForFunction(() => window.__game?.player, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  // ra ngoài thành, bật treo máy, rơi 1 linh thú cách 10 m
  const r = await page.evaluate(async () => {
    const g = window.__game, P = g.player, A = g.auto, W = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = { map0: g.mapId };
    P.gold = 1e5;
    A.set.climb = -1; P.level = 30;
    out.offTarget = A.climbTarget(); // vẫn tính được nhưng không đi
    A.set.climb = 0;
    out.t0 = A.climbTarget();
    A.set.climb = 3;
    out.t3 = A.climbTarget(); // cấp 30 - 3 = 27 → thành 26
    A.set.climb = 0; P.level = 30;
    A.toggle(true);
    for (let i = 0; i < 40 && g.mapId === out.map0; i++) await W(250);
    await W(1500);
    out.map1 = g.mapId; out.lv1 = window.__game.mapId && g.world.def.level;
    out.on = A.on; out.state = A.state; out.anchor = !!A.anchor;
    await W(4000);
    out.stillOn = A.on; out.map2 = g.mapId;
    out.msg = document.getElementById('msg').textContent;
    A.toggle(false);
    g.ui.open = { L: 'inv', R: 'autoPane' }; g.ui.render();
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
