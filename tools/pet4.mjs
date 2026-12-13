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
      P = g.player,
      W = (ms) => new Promise((r) => setTimeout(r, ms));
    const mk = g.petStock[0];
    P.equip.pet = mk;
    g.redress();
    await W(2500);
    const out = { petOn: !!g.pet, range: g.pet && g.pet.range() };
    // 1) đứng yên, rơi đồ cách 3-6 m
    const p0 = [P.p.x, P.p.z], inv0 = P.inv.filter(Boolean).length, gold0 = P.gold;
    g.drop({ item: g.smithStock[0] }, P.p.x + 5, P.p.z);
    g.drop({ item: g.smithStock[1] }, P.p.x - 5, P.p.z);
    g.drop({ gold: 50 }, P.p.x, P.p.z + 4);
    const pp0 = [g.pet.p.x, g.pet.p.z];
    let petMax = 0;
    for (let k = 0; k < 15; k++) {
      await W(100);
      petMax = Math.max(petMax, Math.hypot(g.pet.p.x - pp0[0], g.pet.p.z - pp0[1]));
    }
    out.still = { invGain: P.inv.filter(Boolean).length - inv0, goldGain: P.gold - gold0, left: g.items.length, petMoved: +petMax.toFixed(2), playerMoved: +Math.hypot(P.p.x - p0[0], P.p.z - p0[1]).toFixed(2) };
    // 2) click nhặt món nằm xa ngoài tầm: người chỉ đi lại gần, linh thú hút
    const far = g.smithStock[2];
    g.drop({ item: far }, P.p.x + 18, P.p.z);
    await W(100);
    const o = g.items.find((i) => i.item === far);
    if (o) g.walkUse(o, () => {}, Math.max(2, g.pet.range() - 2));
    await W(4000);
    out.far = { picked: P.inv.includes(far) || Object.values(P.equip).includes(far), onGround: g.items.some((i) => i.item === far), dist: o ? +Math.hypot(o.x - P.p.x, o.z - P.p.z).toFixed(1) : null };
    // 3) đi qua bạc dưới chân khi có linh thú: người không tự nhặt (linh thú hút)
    return out;
  });
  await page.screenshot({ path: '.shots/pet.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
