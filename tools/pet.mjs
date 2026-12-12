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
    P.gold = 99999;
    const smith = g.npcs.find((n) => n.role === 'smith');
    g.useNpc(smith);
    await new Promise((r) => setTimeout(r, 500));
    const shown = document.body.innerText.includes('Linh thú') ;
    const n0 = g.petStock.length, pet = g.petStock[0];
    g.buy(pet, 10, false);
    await new Promise((r) => setTimeout(r, 2500));
    return { n0, n1: g.petStock.length, shown, worn: P.equip.pet?.name, has: !!g.pet };
  });
  await page.screenshot({ path: '.shots/pet.png' });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: '.shots/rebirth.png' });
} finally {
  await browser.close();
  server.kill();
}
