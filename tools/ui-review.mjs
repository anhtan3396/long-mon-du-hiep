// Chụp mọi màn hình / bảng trên nhiều cỡ màn hình + tự dò chữ tràn (scrollWidth > clientWidth, phần tử ra ngoài viewport).
// Chạy: npm run build && node tools/ui-review.mjs   → ảnh ở .shots/ui/<device>-<screen>.png, báo cáo ở .shots/ui/report.json
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = '.shots/ui';
mkdirSync(OUT, { recursive: true });
const srv = spawn('npx', ['vite', 'preview', '--port', '4178', '--strictPort']);
await new Promise((r) => setTimeout(r, 3000));
const URL = 'http://localhost:4178/';

const DEVICES = {
  desktop: { viewport: { width: 1280, height: 720 } },
  iphone: devices['iPhone 13 landscape'],
  // Android nhỏ ngang (vd Galaxy A-series 360x740 → 740x360)
  android: { ...devices['Galaxy S9+ landscape'], viewport: { width: 740, height: 360 } },
};
const only = process.env.DEV ? process.env.DEV.split(',') : Object.keys(DEVICES);

// tìm phần tử bị tràn chữ / ra ngoài màn hình
const probe = () => {
  const vw = innerWidth,
    vh = innerHeight,
    out = [];
  const desc = (e) =>
    (e.id ? '#' + e.id : '') +
    (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '') +
    ' "' + (e.textContent || '').trim().slice(0, 30) + '"';
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('[hidden]') || e.tagName === 'CANVAS' || e.closest('#labels')) continue;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const textLeaf = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (textLeaf && e.scrollWidth > e.clientWidth + 2 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll')
      out.push({ kind: 'tràn chữ', el: desc(e), w: e.clientWidth, need: e.scrollWidth });
    if (cs.position === 'fixed' || cs.position === 'absolute') {
      if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1)
        out.push({ kind: 'ra ngoài màn', el: desc(e), rect: [r.left, r.top, r.right, r.bottom].map(Math.round) });
    }
  }
  // tap target < 32px trên cảm ứng
  if (document.body.classList.contains('touch'))
    for (const b of document.querySelectorAll('button, .slot, .cell')) {
      if (b.closest('[hidden]')) continue;
      const r = b.getBoundingClientRect();
      if (r.width && (r.width < 30 || r.height < 30))
        out.push({ kind: 'nút nhỏ', el: desc(b), size: [Math.round(r.width), Math.round(r.height)] });
    }
  return out;
};

const report = {};
const b = await chromium.launch({
  executablePath: CHROME,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
for (const dev of only) {
  const ctx = await b.newContext(DEVICES[dev]);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const shot = async (name) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${OUT}/${dev}-${name}.png` });
    const issues = await p.evaluate(probe);
    report[`${dev}/${name}`] = issues;
    console.log(dev, name, issues.length ? issues.length + ' vấn đề' : 'ok');
  };
  await p.goto(URL);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForSelector('#create button', { timeout: 60000 });
  await shot('01-create');
  await p.locator('#create button').last().click();
  await p.waitForFunction(() => window.__game?.player && !document.getElementById('hud').hidden, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await shot('02-first-ingame'); // bảng ngoại hình tự mở?
  const g = (fn, ...a) => p.evaluate(fn, ...a);
  // cho ít đồ để túi có nội dung
  await g(() => {
    const G = window.__game;
    G.player.gold = 5000;
    G.player.level = 12;
    G.player.skillPts = (G.player.skillPts || 0) + 5;
  });
  await g(() => window.__game.ui.close());
  await shot('03-hud');
  for (const [name, k] of [
    ['04-inv', 'I'],
    ['05-char', 'C'],
    ['06-tree', 'K'],
    ['07-jianghu', 'J'],
    ['08-auto', 'O'],
    ['09-look', 'V'],
  ]) {
    await g((k) => {
      window.__game.ui.close();
      window.__game.key(k);
    }, k);
    await shot(name);
  }
  await g(() => window.__game.ui.close());
  await g(() => window.__game.ui.stash());
  await shot('10-stash');
  await g(() => {
    const G = window.__game;
    G.ui.close();
    const npc = G.npcs.find((n) => n.role === 'shop');
    if (npc) G.ui.shop(npc);
  });
  await shot('11-shop');
  await g(() => {
    const G = window.__game;
    G.ui.close();
    const npc = G.npcs.find((n) => !['shop', 'smith', 'stash', 'travel'].includes(n.role));
    if (npc) G.ui.talk(npc);
  });
  await shot('12-talk');
  await g(() => {
    window.__game.ui.close();
    document.getElementById('automap').hidden = false;
  });
  await shot('13-automap');
  await g(() => {
    document.getElementById('automap').hidden = true;
    document.getElementById('dead').hidden = false;
  });
  await shot('14-dead');
  report[`${dev}/errors`] = errs;
  await ctx.close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
await b.close();
srv.kill();
