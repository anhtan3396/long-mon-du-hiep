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
    const out = {};
    P.sock = { weapon: ['kim1', null, null] }; // save cũ 3 lỗ
    P.gold = 1e6;
    P.gems = { kim3: 4, huyet3: 2 };
    P.plus.weapon = 12; P.plus.head = 8;
    g.gemSig = null; g.gemT = 0;
    await W(2600);
    out.sock = JSON.stringify(Object.fromEntries(Object.entries(P.sock).filter(([, h]) => h.some(Boolean))));
    out.bag = JSON.stringify(P.gems);
    P.plus.weapon = 11; g.gemSig = null; g.gemT = 0;
    await W(2600);
    out.after11 = JSON.stringify(P.sock.weapon);
    P.plus.weapon = 12; g.gemSig = null; g.gemT = 0; await W(2600);
    g.ui.shopNpc = g.npcs.find((n) => n.role === 'smith');
    g.ui.open = { L: 'inv', R: 'gemPane' }; g.ui.forgeSlot = 'weapon'; g.ui.render();
    await W(300);
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
