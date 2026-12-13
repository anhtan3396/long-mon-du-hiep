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
    const g = window.__game, P = g.player, W = (ms) => new Promise((r) => setTimeout(r, ms));
    const I = window.__dev, S = window.__dev;
    const out = {};
    P.level = 30; P.recalc();
    P.inv = P.inv.map(() => null);
    let k = 0;
    const put = (it) => it && (P.inv[k++] = it);
    // bộ phái mình (jian) 7 món + bộ chung 'thiet' 5 món + 20 món thường cấp 30 lẫn lộn
    const J = S.SETS.jian.pieces;
    for (let i = 0; i < 7; i++) put(I.makeSetItem('jian', 28, J[i]));
    for (let i = 0; i < 5; i++) put(I.makeSetItem('thiet', 30, S.SETS.thiet.pieces[i], 'jian'));
    for (let i = 0; i < 20; i++) put(I.makeItem(30, { kind: 'jian' }));
    // kiểu cũ: mặc tham lam từng món một
    const greedy = () => {
      for (let n = 0; n < 12; n++) {
        let bv = window.__dev.power(P), bi = -1, bs = null;
        P.inv.forEach((it, i) => {
          if (!it || (it.slot === 'weapon' && it.kind !== 'jian')) return;
          for (const sl of it.slot === 'ring' ? ['ring', 'ring2'] : [it.slot]) {
            const o = P.equip[sl]; P.equip[sl] = it; P.recalc();
            const v = window.__dev.power(P) + (o ? 0 : 1e6); P.equip[sl] = o; P.recalc();
            if (v > bv) ((bv = v), (bi = i), (bs = sl));
          }
        });
        if (bi < 0) break;
        const it = P.inv[bi]; P.inv[bi] = P.equip[bs] || null; P.equip[bs] = it; P.recalc();
      }
    };
    const snap = P.inv.slice();
    greedy();
    out.oldPower = window.__dev.power(P);
    out.oldSets = JSON.stringify(I.setCount(P.equip));
    for (const sl of Object.keys(P.equip)) if (sl !== 'pet') P.equip[sl] = null;
    P.inv = snap; P.recalc();
    const t0 = performance.now();
    g.equipBest(true);
    out.ms = Math.round(performance.now() - t0);
    out.power = window.__dev.power(P);
    out.sets = JSON.stringify(I.setCount(P.equip));
    out.msg = document.querySelector('#msg, .msg, #say')?.innerText;
    // so với leo từng món kiểu cũ: lấy món mạnh nhất từng ô riêng lẻ
    // lưu bộ 1, mặc bộ chung bắt buộc, rồi mặc lại bộ 1
    g.saveOutfit(0);
    const before = JSON.stringify(Object.values(P.equip).map((x) => x && x.id));
    g.equipBest(true, 'thiet');
    out.forced = JSON.stringify(I.setCount(P.equip));
    g.loadOutfit(0);
    out.restored = JSON.stringify(Object.values(P.equip).map((x) => x && x.id)) === before;
    out.invCount = P.inv.filter(Boolean).length;
    g.ui.open = { L: 'inv', R: null }; g.ui.render();
    await W(300);
    out.ui = document.querySelector('#panelL')?.innerText.slice(0, 400);
    return out;
  });
  await page.screenshot({ path: '.shots/gem.png' });
  console.log(JSON.stringify(r));
} finally {
  await browser.close();
  server.kill();
}
