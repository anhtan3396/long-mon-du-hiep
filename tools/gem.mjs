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
    P.level = 60; P.gold = 1e6;
    const all = P.C.tree.flatMap((b) => b.skills);
    for (const S of all) P.skills[S.id] = Math.max(P.skills[S.id] || 0, 3);
    P.bar = all.filter((S) => S.type !== 'passive').slice(-6).map((S) => S.id);
    P.recalc(); g.ui.buildSkills();
    g.rebirth(); await W(2500);
    P.gainXp(3000); // lên vài cấp
    const r = { lv: P.level, locked: document.querySelectorAll('#skills .slot.locked').length, pick: g.auto.pickExit()?.to };
    g.ui.open = { L: 'char', R: 'tree' }; g.ui.render();
    await W(300);
    return r;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
