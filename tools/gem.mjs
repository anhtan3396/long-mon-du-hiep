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
    const out = { maps: [] };
    P.level = 90; P.recalc(); P.life = P.maxLife;
    for (const id of ['luucau', 'phutang', 'beihai', 'heishui', 'huoyan', 'congling', 'luucau_cave']) {
      await g.loadMap(id);
      await W(2500);
      out.packs = (out.packs || []).concat([g.packs?.length]);
      out.maps.push([id, g.world?.def?.name || g.mapId, g.enemies?.length, (g.enemies || []).reduce((m, e) => Math.max(m, e.level), 0)]);
    }
    // giết thủ lĩnh để xem đồ rơi
    const b = g.enemies.find((e) => e.boss);
    out.boss = b && [b.name, b.level];
    if (b) { b.hurt ? b.hurt(1e9, P) : (b.life = 0); await W(800); }
    out.drops = g.items.filter((i) => i.item).map((i) => [i.item.name, i.item.rarity, Object.keys(i.item.mods || {}).length, i.item.q || 1]);
    g.ui.open = { L: null, R: 'jianghu' }; g.ui.render();
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
