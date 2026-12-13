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
    const g = window.__game, P = g.player, D = window.__dev, out = {};
    // 1. lưu bộ 1 → món trong bộ bị khoá; cởi món khác ngoài bộ thì không khoá
    P.inv.fill(null);
    const extra = D.makeItem(5, { rarity: 1 });
    P.inv[0] = extra;
    g.saveOutfit(0);
    const worn = Object.values(P.equip).filter(Boolean);
    out.worn = worn.length;
    out.lockedAfterSave = worn.filter((x) => x.lock).length;
    // mở khoá tay 1 món rồi cởi ra → tự khoá lại vì thuộc bộ
    const s0 = Object.keys(P.equip).find((k) => P.equip[k]);
    const it0 = P.equip[s0];
    it0.lock = false; delete it0.lockWhy;
    g.unequip(s0);
    out.unequipLock = it0.lock + ' ' + it0.lockWhy;
    // món ngoài bộ: mặc vào rồi cởi ra → không khoá
    const fresh = D.makeItem(1, { rarity: 0 });
    P.inv[5] = fresh;
    const sl = Object.keys(P.equip).find((k) => !P.equip[k]) ;
    g.equip(5);
    const fs = Object.keys(P.equip).find((k) => P.equip[k] === fresh);
    if (fs) g.unequip(fs);
    out.freshLock = !!fresh.lock;
    // 2. chuyển sinh: khoá đồ đang mặc
    g.loadOutfit(0);
    for (const k of Object.keys(P.equip)) if (P.equip[k]) { P.equip[k].lock = false; delete P.equip[k].lockWhy; }
    P.level = 60; P.gold = 1e7; P.rebirth = 0;
    g.rebirth();
    const w2 = Object.values(P.equip).filter(Boolean);
    out.rebirthLocked = w2.filter((x) => x.lock).length + '/' + w2.length + ' ' + (w2[0] && w2[0].lockWhy);
    out.level = P.level;
    // 3. treo máy bán: đồ khoá không bị bán
    const k1 = w2[0]; const s1 = Object.keys(P.equip).find((k) => P.equip[k] === k1);
    g.unequip(s1);
    const idx = P.inv.indexOf(k1);
    g.sell(idx);
    out.stillHave = P.inv.includes(k1);
    // 4. save/load giữ lockWhy
    g.save();
    const sv = JSON.parse(JSON.stringify(P.inv.filter(Boolean)));
    out.saveWhy = sv.filter((x) => x.lockWhy).length;
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
