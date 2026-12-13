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
    // 1) rơi ngọc dưới chân, đi qua là nhặt
    g.drop({ gem: 'kim1' }, P.p.x, P.p.z);
    await W(400);
    out.picked = P.gems.kim1 === 1;
    // 2) khảm vào binh khí lỗ 1 → sát thương tăng
    const m0 = P.dmgMul(), pw0 = g.ui && (await import('/js/gear.js').catch(() => null));
    g.socketGem('weapon', 0, 'kim1');
    out.dmgUp = +(P.dmgMul() - m0).toFixed(3);
    out.bagAfter = P.gems.kim1 || 0;
    // 3) lỗ 2 khóa khi ô +0
    P.gems.huyet1 = 3;
    g.socketGem('weapon', 1, 'huyet1');
    out.hole2Locked = !P.sock.weapon[1];
    // 4) ghép 3 huyet1 -> huyet2
    P.gold = 100000;
    g.mergeGem('huyet1');
    out.merged = P.gems.huyet2 === 1 && !P.gems.huyet1;
    // 5) +5 mở lỗ 2; khảm tốt nhất đặt huyet2 vào
    P.plus.body = 5;
    const life0 = P.maxLife;
    g.gemBest(true);
    await W(300);
    out.sock = JSON.stringify(P.sock);
    out.lifeUp = P.maxLife - life0;
    // 6) tháo
    g.unsocketGem('weapon', 0);
    out.unsock = P.gems.kim1 === 1 && !P.sock.weapon[0];
    // 7) lưu + đọc lại
    g.socketGem('weapon', 0, 'kim1');
    g.save();
    const sv = JSON.stringify(localStorage).includes('kim1');
    out.saved = sv;
    // 8) mở thẻ khảm ngọc
    g.ui.shopNpc = g.npcs.find((n) => n.role === 'smith');
    g.ui.open = { L: 'inv', R: 'gemPane' };
    P.plus.weapon = 10;
    P.gems = { kim2: 1, huyet1: 4, tu3: 1, lam1: 2, bach4: 1 };
    P.sock.weapon = ['kim3', 'tu2', null];
    g.redress();
    await W(500);
    g.ui.forgeSlot = 'weapon';
    g.ui.render();
    await W(300);
    out.pane = document.querySelector('#panelR')?.innerText.slice(0, 300);
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
