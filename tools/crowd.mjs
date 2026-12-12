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
    P.maxLife = P.life = 1e9;
    const ids = ['bandit', 'wolf', 'bandit_spear', 'jiangshi', 'bone', 'fox'];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 6.28,
        d = 4 + (i % 4) * 3;
      await g.spawnEnemy(ids[i % ids.length], 5, P.p.x + Math.cos(a) * d, P.p.z + Math.sin(a) * d);
    }
    const acc = { up: 0, rd: 0, n: 0 };
    const U = g.update.bind(g),
      RR = g.renderer.render.bind(g.renderer);
    g.update = (dt) => {
      const t = performance.now();
      U(dt);
      acc.up += performance.now() - t;
    };
    g.renderer.render = (s, c) => {
      const t = performance.now();
      RR(s, c);
      g.renderer.getContext().finish();
      acc.rd += performance.now() - t;
      acc.n++;
    };
    const sec = async () => {
      acc.up = acc.rd = acc.n = 0;
      const t0 = performance.now();
      await new Promise((ok) => setTimeout(ok, 4000));
      return {
        fps: Math.round((acc.n * 1000) / (performance.now() - t0)),
        update: +(acc.up / acc.n).toFixed(1),
        render: +(acc.rd / acc.n).toFixed(1),
        calls: g.renderer.info.render.calls,
        tris: g.renderer.info.render.triangles,
        alive: g.enemies.filter((e) => e.alive).length,
      };
    };
    const out = {};
    await sec(); // (khởi động: dịch shader)
    out.a = await sec();
    out.b = await sec();
    out.c = await sec();
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
} finally {
  await browser.close();
  server.kill();
}
