// đo rò bộ nhớ GPU: sinh rồi gỡ quái liên tục, xem geometry/texture có về lại không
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
const page = await browser.newPage();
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
      M = () => ({ ...g.renderer.info.memory });
    const out = [M()];
    const P = g.player;
    for (let round = 0; round < 3; round++) {
      for (const id of ['bandit', 'wolf', 'bandit_spear', 'jiangshi', 'bone', 'fox'])
        await g.spawnEnemy(id, 5, P.p.x + 3, P.p.z + 3);
      await new Promise((ok) => setTimeout(ok, 800));
      for (const e of [...g.enemies]) g.removeEnemy(e);
      await new Promise((ok) => setTimeout(ok, 500));
      out.push(M());
    }
    return out;
  });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
