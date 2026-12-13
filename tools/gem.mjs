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
    const g = window.__game, P = g.player, D = window.__dev, W = (ms) => new Promise((r) => setTimeout(r, ms));
    g.auto.stop?.(); if (g.pet) g.pet.range = () => 0;
    const it = D.makeItem(10); it.rarity = 3;
    g.drop({ item: it }, P.p.x + 40, P.p.z + 40);
    g.drop({ gold: 50 }, P.p.x + 42, P.p.z + 40);
    const n0 = g.items.length;
    const t0 = g.time;
    // tua thời gian: chỉnh t của đồ
    for (const x of g.items) x.t = g.time - 25;
    g.expT = 0; g.expireItems();
    const n25 = g.items.length;
    for (const x of g.items) x.t = g.time - 31;
    g.expT = 0; g.expireItems();
    const n31 = g.items.length;
    // quái hồi sinh
    const pk = g.world.packs.find((p) => !p.boss && p.hero == null);
    let rs = null;
    if (pk) {
      pk.cleared = true; pk.spawned = false; pk.clearedAt = g.time - 25;
      P.p.x = pk.x + 200; P.p.z = pk.z + 200;
      g.respawnT = 0; g.respawnPacks(); const a = pk.cleared;
      pk.clearedAt = g.time - 31; g.respawnT = 0; g.respawnPacks();
      rs = { at25: a, at31: pk.cleared };
    }
    return { n0, n25, n31, rs };
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
