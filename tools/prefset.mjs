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
    // đang mặc 6 món Vàng; trong túi có bản sao yếu hơn 15% nhưng là đồ bộ Sát Thần (6 món khác nhau)
    const slots = ['head', 'body', 'acc', 'arms', 'legs', 'feet'];
    let id = 9000;
    slots.forEach((s, i) => {
      P.equip[s] = { id: id++, slot: s, base: s + '1', icon: 'X', rarity: 2, level: 40, name: 'Vàng ' + s, def: 100, mods: { dmgPct: 30, life: 40 } };
      P.inv[10 + i] = { id: id++, slot: s, base: s + '1', icon: 'X', rarity: 4, level: 40, name: 'Bộ ' + s, def: 85, mods: { dmgPct: 25, life: 34 }, set: 'kim', piece: [2, 6, 3, 7, 8, 1][i] };
    });
    P.recalc();
    g.auto.set.preferSet = false;
    g.equipBest(true);
    const off = Object.values(P.equip).filter((x) => x && x.set).length;
    g.auto.set.preferSet = true;
    g.equipBest(true);
    const on = Object.values(P.equip).filter((x) => x && x.set).length;
    return { off, on };
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: '.shots/rebirth.png' });
} finally {
  await browser.close();
  server.kill();
}
