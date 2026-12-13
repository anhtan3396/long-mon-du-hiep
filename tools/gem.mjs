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
    const g = window.__game, W = (ms) => new Promise((r) => setTimeout(r, ms));
    // dựng save kiểu cũ: ngọc theo ô (sock), đồ không có lỗ
    let snap;
    const orig = g.cloud.queue.bind(g.cloud);
    g.cloud.queue = (o) => ((snap = o), orig(o));
    g.save();
    g.cloud.queue = orig;
    const s = JSON.parse(JSON.stringify(snap.data || snap));
    for (const it of [...Object.values(s.equip), ...s.inv]) if (it) delete it.holes;
    s.sock = { weapon: ['kim3', 'huyet2', null, null], head: ['tu1', null, null, null] };
    s.gems = { bach1: 2 };
    g.noSave = false;
    await g.start(s);
    await W(3500);
    const P = g.player;
    return {
      keys: Object.keys(snap).slice(0, 5),
      holes: Object.fromEntries(Object.entries(P.equip).filter(([, x]) => x).map(([k, x]) => [k, x.holes])),
      bag: P.gems,
      sock: P.sock,
    };
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
