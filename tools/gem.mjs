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
    const out = {};
    out.mana0 = P.maxMana;
    out.wTip = document.createElement('div');
    out.weaponMana = P.equip.weapon && (await import('/js/items.js').catch(() => null)) ? 1 : 0;
    // tự ghép + tự khảm: thả 9 Kim Ngọc cấp 1 + 1 Huyết, cho ô binh khí +10, ô thân +5
    P.gold = 50000;
    P.plus.weapon = 10;
    P.plus.body = 5;
    P.gems = { kim1: 9, huyet1: 1 };
    g.gemSig = null; g.gemT = 0;
    await W(2600);
    out.gems = JSON.stringify(P.gems);
    out.sock = JSON.stringify(Object.fromEntries(Object.entries(P.sock).filter(([, h]) => h.some(Boolean))));
    out.gold = P.gold;
    // tắt cả 2: nhặt thêm thì không tự làm
    g.auto.set.autoMergeGem = false; g.auto.set.autoGem = false;
    P.gems.lam1 = 3; g.gemSig = null; g.gemT = 0;
    await W(2600);
    out.offKept = P.gems.lam1 === 3;
    out.mana1 = P.maxMana;
    g.ui.shopNpc = g.npcs.find((n) => n.role === 'smith');
    g.ui.open = { L: 'inv', R: 'gemPane' };
    g.ui.forgeSlot = 'weapon';
    g.ui.render();
    await W(300);
    // hover vào ô binh khí để xem dòng Nội lực
    const eq = document.querySelector('.equip .eq');
    eq.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    eq.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await W(300);
    out.tip = document.querySelector('#tip')?.innerText;
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
