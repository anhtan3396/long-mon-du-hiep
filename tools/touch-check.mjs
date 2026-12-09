// Kiểm tra điều khiển cảm ứng: kéo cần → nhân vật đi; màn dọc → hiện lớp nhắc xoay ngang.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const srv = spawn('npx', ['vite', 'preview', '--port', '4177', '--strictPort']);
await new Promise((r) => setTimeout(r, 3000));
const b = await chromium.launch({
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
let ok = true;
try {
  const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:4177/');
  await p.waitForSelector('#create button', { timeout: 60000 });
  await p.locator('#create button').last().click();
  await p.waitForFunction(
    () => window.__game?.player && !document.getElementById('hud').hidden,
    null,
    { timeout: 60000 },
  );
  await p.waitForTimeout(1500);
  const pos = () =>
    p.evaluate(() => {
      const P = window.__game.player.p;
      return { x: +P.x.toFixed(2), z: +P.z.toFixed(2) };
    });
  // bảng chỉnh ngoại hình tự mở lúc tạo nhân vật → bấm × để đóng
  await p.locator('#panelL button.close').tap();
  await p.waitForTimeout(300);
  const a = await pos();
  // kéo cần sang phải 2 giây bằng touch thật (CDP)
  const cdp = await ctx.newCDPSession(p);
  const t = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
  await t('touchStart', 150, 250);
  for (let i = 1; i <= 10; i++) await t('touchMove', 150 + i * 7, 250);
  await p.waitForTimeout(2000);
  await p.screenshot({ path: '.shots/touch-stick.png' });
  await t('touchEnd');
  const c = await pos();
  const moved = Math.hypot(c.x - a.x, c.z - a.z);
  console.log('cần điều khiển: đi được', moved.toFixed(2), 'ô', moved > 1 ? '✅' : '❌');
  ok &&= moved > 1;
  // nút Treo máy
  await p.locator('#autoBtnM').tap();
  const on = await p.evaluate(() => window.__game.auto.on);
  console.log('nút Treo máy:', on ? 'bật được ✅' : 'không bật (có thể đang trong thành)');
  // màn dọc
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  const rot = await p.evaluate(() => getComputedStyle(document.getElementById('rotate')).display);
  console.log('màn dọc → lớp nhắc xoay:', rot === 'flex' ? 'hiện ✅' : '❌ ' + rot);
  ok &&= rot === 'flex';
  await p.screenshot({ path: '.shots/touch-portrait.png' });
  console.log('lỗi JS:', errs.length ? errs : 'không có');
  ok &&= errs.length === 0;
} catch (e) {
  console.error('❌', e.message);
  ok = false;
}
await b.close();
srv.kill();
console.log(ok ? '✅ TOUCH PASS' : '❌ TOUCH FAIL');
process.exit(ok ? 0 : 1);
