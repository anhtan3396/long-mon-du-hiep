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
    const C = (x) => JSON.parse(JSON.stringify(x ?? null));
    const A = g.auto, sm = g.npcs.find((n) => n.role === 'smith');
    const w = D.makeItem(P.level + 1, { rarity: 2, base: P.equip.weapon.base });
    w.holes = [null, null];
    P.equip.weapon = w; P.recalc();
    P.gems = { kim1: 4 };
    P.gold = 9000;
    const log = [];
    A.state = 'shop';
    A.on = true;
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      await W(500);
      if (log[log.length - 1] !== A.state) log.push(A.state);
      if (A.state === 'leave' || A.state === 'stash') break;
    }
    A.on = false;
    return { states: log, holes: C(w.holes), bag: C(P.gems), dSmith: Math.hypot(sm.p.x - P.p.x, sm.p.z - P.p.z).toFixed(1) };
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
