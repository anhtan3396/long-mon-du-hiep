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
    const pet = g.smithStock.find((x) => x.pet);
    if (!pet) return { err: 'no pet in shop' };
    P.inv[5] = pet;
    const auto = g.equipIfBetter(5);
    await new Promise((r) => setTimeout(r, 2500));
    const has = !!g.pet, g0 = P.gold, t0 = { ...P.t };
    // rải 5 đống bạc cách 3 m
    for (let k = 0; k < 5; k++) g.drop({ gold: 10 }, P.p.x + 3, P.p.z + 3);
    await new Promise((r) => setTimeout(r, 5000));
    return { name: pet.name, mods: pet.mods, auto, has, picked: P.gold - g0, left: g.items.filter((i) => i.gold).length,
      goldPct: P.t.goldPct || 0, xp: P.t.xpPct || 0 };
  });
  await page.screenshot({ path: '.shots/pet.png' });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: '.shots/rebirth.png' });
} finally {
  await browser.close();
  server.kill();
}
