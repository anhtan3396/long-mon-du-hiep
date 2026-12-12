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
      P = g.player,
      out = {},
      wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    out.low = (await g.enterTower(1), g.mapId);
    P.level = 35;
    P.recalc();
    await g.enterTower(1);
    out.map = g.mapId;
    out.name = g.world.def.name;
    out.packs = g.world.packs.length;
    P.maxLife = P.life = 1e9;
    // đứng cạnh Thủ Tháp cho nhóm đó thức dậy rồi hạ
    const b = g.world.bossAt;
    P.p.set(b.x + 4, 0, b.z);
    await wait(6000);
    out.dbg = {
      p: [P.p.x | 0, P.p.z | 0],
      b: [b.x | 0, b.z | 0],
      bp: g.world.packs.find((k) => k.boss),
      en: g.enemies.map((e) => e.id + (e.boss ? '!' : '')),
      alive: P.alive,
    };
    out.dbg.bp = out.dbg.bp && { s: out.dbg.bp.spawned, x: out.dbg.bp.x | 0, z: out.dbg.bp.z | 0 };
    const boss = g.enemies.find((e) => e.boss);
    out.boss = boss && boss.name + ' lv' + boss.level;
    if (boss) boss.hurt(1e9, P);
    await wait(1500);
    out.bossAlive = boss && boss.alive;
    out.exits = g.world.exits.map((e) => e.name + (e.floor ? '#' + e.floor : ''));
    out.best = P.towerBest;
    const up = g.world.exits.find((e) => e.floor);
    if (up) {
      g.exitLock = false;
      await g.useExit(up);
    }
    out.after = g.world.def.name;
    g.save();
    out.saved = JSON.parse(
      localStorage.getItem(Object.keys(localStorage).find((k) => /save|lmdh|longmen/i.test(k))) ||
        '{}',
    ).towerFloor;
    const out2 = g.world.exits.find((e) => !e.floor);
    g.exitLock = false;
    await g.useExit(out2);
    out.back = g.mapId;
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
} finally {
  await browser.close();
  server.kill();
}
