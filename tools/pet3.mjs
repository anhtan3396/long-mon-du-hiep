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
    const g = window.__game,
      P = g.player;
    P.p.x += 0; 
    const ex = g.world.exits[0];
    // điểm đi được, ngoài thành, cách cổng ~20 m về phía trong
    const T = g.world.def.town, c = { x: T.at[0], z: T.at[1] };
    let sx = 0, sz = 0;
    for (let k = 0; k < 400; k++) {
      const x = c.x + (Math.random() - 0.5) * 140, z = c.z + (Math.random() - 0.5) * 140;
      if (Math.hypot(x - c.x, z - c.z) > T.radius + 15 && g.world.walk(x, z) && g.world.walk(x + 10, z) && g.world.walk(x + 5, z)) { sx = x; sz = z; break; }
    }
    P.p.set(T.at[0], 0, T.at[1]);
    
    await new Promise((r) => setTimeout(r, 300));
    const pet = g.smithStock ? null : null;
    const mk = g.petStock[0];
    g.petStock = [];
    // đeo sẵn 1 linh thú, đợi nó hiện
    P.inv[3] = g.petStock.length ? null : null;
    const own = window.__ownPet;
    P.equip.pet = mk; g.redress();
    await new Promise((r) => setTimeout(r, 2000));
    const inv0 = P.inv.filter(Boolean).length, g0 = P.gold;
    // rơi 1 thuốc + 2 món đồ + bạc cách 4 m (trong tầm linh thú)
    g.drop({ item: g.smithStock[0] }, P.p.x + 4, P.p.z);
    g.drop({ item: g.smithStock[1] }, P.p.x - 4, P.p.z);
    g.drop({ gold: 50 }, P.p.x, P.p.z + 4);
    window.__start = [P.p.x, P.p.z];
    const tr = [];
    for (let k = 0; k < 8; k++) { await new Promise((r) => setTimeout(r, 1000)); tr.push([P.p.x.toFixed(1), P.p.z.toFixed(1), P.order?.loot?.item === mk, !!P.order?.path?.length || !!P.path?.length]); }
    window.__tr = tr;
    return { canT: g.items.map((i) => [!!i.item, g.auto.canTake(i), g.pet.skip.has(i), Math.hypot(i.x-P.p.x,i.z-P.p.z).toFixed(1)]), goal: !!g.pet.goal, pp: [g.pet.p.x.toFixed(1), g.pet.p.z.toFixed(1)], petHas: !!g.pet, left: g.items.filter(i=>i.item && (i.item===g.smithStock[0]||i.item===g.smithStock[1])).length, gold: P.gold, tr: window.__tr, it: (() => { const o = g.items.find((i) => i.item === mk); return o && [o.x.toFixed(1), o.z.toFixed(1)]; })(), st: g.auto.state, town: g.inTown, anchor: !!g.auto.anchor, d: Math.hypot(P.p.x-(g.items.find(i=>i.item===mk)||{x:0}).x, P.p.z-(g.items.find(i=>i.item===mk)||{z:0}).z), order: P.order && Object.keys(P.order), msg: document.querySelector('#msg')?.textContent, on: g.auto.on, inv: P.inv.filter(Boolean).length };
  });
  await page.screenshot({ path: '.shots/pet.png' });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: '.shots/rebirth.png' });
} finally {
  await browser.close();
  server.kill();
}
