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
  const r = await page.evaluate(async () => {
    const g = window.__game,
      P = g.player;
    P.level = 45;
    const out = {};
    const ring = (id, mods, extra = {}) => ({
      id,
      base: 'ring',
      slot: 'ring',
      icon: 'Giới',
      rarity: 2,
      level: 40,
      name: 'Nhẫn ' + id,
      mods,
      ...extra,
    });
    P.equip.ring = null;
    P.equip.ring2 = null;
    P.inv[0] = ring(9001, { crit: 6 });
    P.inv[1] = ring(9002, { dmgPct: 30 });
    P.inv[2] = ring(9003, { str: 1 });
    g.equipBest(true);
    out.after = [P.equip.ring?.name, P.equip.ring2?.name];
    out.left = P.inv.slice(0, 3).map((x) => x && x.name);
    // đồ bộ: 2 nhẫn khác món cùng bộ tính 2, nhẫn trùng tính 1
    P.equip.ring = ring(9101, {}, { rarity: 4, set: 'sat', piece: 1, name: 'Sát Thần Huyết Giới' });
    P.equip.ring2 = ring(9102, {}, { rarity: 4, set: 'sat', piece: 9, name: 'Sát Thần Giới' });
    P.recalc();
    out.crit2 = Math.round(P.crit);
    P.equip.ring2 = ring(
      9103,
      {},
      { rarity: 4, set: 'sat', piece: 1, name: 'Sát Thần Huyết Giới' },
    );
    P.recalc();
    out.crit1 = Math.round(P.crit);
    g.ui.open = { L: 'inv', R: null };
    g.ui.render();
    await new Promise((ok) => setTimeout(ok, 500));
    return out;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: '.shots/ring.png' });
} finally {
  await browser.close();
  server.kill();
}
