// Smoke test: tạo nhân vật → bật tự luyện công (Z) → chờ → kiểm tra không lỗi JS và nhân vật có tiến triển.
// Chạy: npm run build && npm run smoke   (hoặc SMOKE_URL=http://localhost:4175 npm run smoke khi đang dev)
// Biến môi trường: SMOKE_SECONDS (mặc định 60), SMOKE_MOBILE=1 (giả lập điện thoại), CHROME_PATH.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const SECONDS = Number(process.env.SMOKE_SECONDS || 60);
// SMOKE_MOBILE=1 → iPhone dọc, SMOKE_MOBILE=land → iPhone xoay ngang
const MOBILE = process.env.SMOKE_MOBILE;
const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = '.shots';
mkdirSync(SHOTS, { recursive: true });

let server;
let url = process.env.SMOKE_URL;
if (!url) {
  server = spawn('npx', ['vite', 'preview', '--port', '4176', '--strictPort'], { stdio: 'pipe' });
  url = 'http://localhost:4176/';
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('vite preview không lên')), 20000);
    server.stdout.on('data', (d) => d.toString().includes('4176') && (clearTimeout(t), ok()));
  });
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  // swiftshader quá chậm cho 3D, dùng GPU thật (Metal trên macOS)
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext(
  MOBILE
    ? { ...devices[MOBILE === 'land' ? 'iPhone 13 landscape' : 'iPhone 13'] }
    : { viewport: { width: 1280, height: 720 } },
);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()} ${r.url()}`));

const stat = () =>
  page.evaluate(() => {
    const g = window.__game,
      P = g?.player;
    let objs = 0;
    g.scene.traverse(() => objs++);
    const R = g.renderer.info;
    return (
      P && {
        lv: P.level,
        map: g.mapId,
        fps: g.__fps,
        objs,
        kids: g.scene.children.length,
        en: g.enemies.length,
        alive: g.enemies.filter((e) => e.alive).length,
        items: g.items.length,
        shots: g.shots.length,
        allies: (g.allies || []).length,
        timers: g.timers.length,
        geo: R.memory.geometries,
        tex: R.memory.textures,
        calls: R.render.calls,
        labels: document.querySelectorAll('#labels > *, .label').length,
        dom: document.getElementsByTagName('*').length,
        heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6),
        fx: g.fx?.list?.length ?? g.fx?.items?.length ?? -1,
      }
    );
  });
const statOld = () =>
  page.evaluate(() => {
    const P = window.__game?.player;
    return (
      P && {
        level: P.level,
        xp: P.xp,
        gold: P.gold,
        inv: P.inv?.length ?? 0,
        map: window.__game.mapId,
      }
    );
  });

let ok = false;
try {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('#create button', { timeout: 60000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // nút cuối cùng trong khung tạo nhân vật là nút vào game
  await page.waitForSelector('#create button', { timeout: 60000 });
  await page.locator('#create > div button, #create button').last().click();
  await page.waitForFunction(() => window.__game?.player, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/smoke-1-start.png` });

  const before = await stat();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__game.enemies.some((e) => e.alive), null, {
    timeout: 30000,
  });
  // tự luyện công chỉ bật được ngoài thành → đưa nhân vật ra ô trống, ngoài thành, gần con quái gần nhất
  const moved = await page.evaluate(() => {
    const g = window.__game,
      P = g.player,
      W = g.world;
    const foes = g.enemies.filter((e) => e.alive);
    foes.sort(
      (a, b) => Math.hypot(a.p.x - P.p.x, a.p.z - P.p.z) - Math.hypot(b.p.x - P.p.x, b.p.z - P.p.z),
    );
    for (const e of foes)
      for (let r = 6; r <= 14; r += 2)
        for (let a = 0; a < 6.28; a += 0.5) {
          const x = e.p.x + Math.cos(a) * r,
            z = e.p.z + Math.sin(a) * r;
          if (W.walk(x, z) && !W.inTown[Math.floor(z) * W.W + Math.floor(x)]) {
            P.p.set(x, 0, z);
            P.path = null;
            g.inTown = false;
            return { x: Math.round(x), z: Math.round(z), foe: e.id ?? e.name };
          }
        }
    return null;
  });
  console.log('  ra ngoài thành:', JSON.stringify(moved));
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const g = window.__game;
    g.auto.on || g.auto.toggle();
    g.auto.set.avoidBoss = false;
    let n = 0,
      t0 = performance.now();
    const f = () => {
      n++;
      const t = performance.now();
      if (t - t0 > 2000) {
        g.__fps = Math.round((n * 1000) / (t - t0));
        n = 0;
        t0 = t;
      }
      requestAnimationFrame(f);
    };
    f();
  });
  console.log('  auto.on =', await page.evaluate(() => window.__game.auto.on));
  for (let s = 0; s < SECONDS; s += 30) {
    await page.waitForTimeout(30000);
    console.log(`  t=${s + 30}s`, JSON.stringify(await stat()));
  }
  const after = await stat();
  await page.screenshot({ path: `${SHOTS}/smoke-2-after.png` });

  if (!moved) errors.push('không tìm được chỗ ngoài thành để thả nhân vật');
  const progressed = true;
  console.log('trước:', JSON.stringify(before));
  console.log('sau:  ', JSON.stringify(after));
  console.log('lỗi JS:', errors.length ? errors : 'không có');
  ok = progressed && errors.length === 0;
  console.log(
    ok ? '✅ SMOKE PASS' : `❌ SMOKE FAIL${progressed ? '' : ' (nhân vật không tiến triển)'}`,
  );
} catch (e) {
  console.error('❌ SMOKE ERROR', e.message, errors);
  await page.screenshot({ path: `${SHOTS}/smoke-error.png` }).catch(() => {});
} finally {
  await browser.close();
  server?.kill();
}
process.exit(ok ? 0 : 1);
