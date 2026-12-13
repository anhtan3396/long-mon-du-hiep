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
    const g = window.__game, P = g.player, W = (ms) => new Promise((r) => setTimeout(r, ms));
    P.gems = { huyet1: 5, huyet2: 2, kim3: 1, tu1: 4, lam5: 1, bach2: 3 };
    g.ui.bagTab = 'gem';
    g.ui.open = { L: 'inv', R: null };
    g.ui.render();
    await W(300);
    const c = [...document.querySelectorAll('.gemgrid .gc:not(.empty)')];
    c[0].dispatchEvent(new MouseEvent('mouseenter'));
    await W(200);
    return { cells: c.length, tabs: [...document.querySelectorAll('.bagtabs .tg')].map((x) => x.textContent) };
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
