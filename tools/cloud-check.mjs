// Thử lưu mạng trọn luồng với máy chủ giả (supabase/test/mock-server.mjs, Postgres + migration thật):
//   máy A tạo nhân vật → đẩy lên → bảng xếp hạng → tạo mã → máy B nhập mã → B có nhân vật của A
//   → A và B cùng chơi → xung đột → chọn bản → khởi động lại lấy đúng bản.
// Chạy: node supabase/test/mock-server.mjs 54400 &  npx vite preview --port 4179 &
//       node tools/cloud-check.mjs http://localhost:4179/ http://localhost:54400
import { chromium, devices } from 'playwright-core';
const URL = process.argv[2] || 'http://localhost:4179/';
const API = process.argv[3] || 'http://localhost:54400';
const GAME = `${URL}?cloud=${encodeURIComponent(API)}`;
const b = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const dev = { ...devices['Galaxy S9+ landscape'], viewport: { width: 740, height: 360 } };
const errs = [];
async function phone(tag) {
  const ctx = await b.newContext(dev); // mỗi context = 1 máy riêng (localStorage riêng)
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(tag + ': ' + e.message));
  return p;
}
const ready = (p) => p.waitForFunction(() => window.__game?.player && window.__game.ready, null, { timeout: 60000 });
const txt = (p, s) => p.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') ?? null, s);
const out = {};

// ---- máy A: nhân vật mới, đẩy lên
const A = await phone('A');
await A.goto(GAME);
await A.waitForSelector('#create button');
await A.evaluate(() => {
  document.querySelector('#create input').value = 'Tân Máy A';
});
await A.locator('#create button').last().click();
await ready(A);
await A.evaluate(async () => {
  const G = window.__game, P = G.player;
  G.ui.close();
  P.gainXp(500);
  P.gold = 1234;
  G.save();
  G.cloud.lastPush = 0;
  await G.cloud.push();
});
out.A_status = await A.evaluate(() => ({ st: window.__game.cloud.status, rev: window.__game.cloud.rev, btn: !document.getElementById('cloudbtn').hidden }));
// bảng xếp hạng
await A.evaluate(() => { const G = window.__game; G.ui.jhTab = 'world'; G.ui.open.R = 'jianghu'; G.ui.render(); });
await A.waitForTimeout(800);
out.A_rank = await txt(A, '#panelR .ranks');
await A.screenshot({ path: '.shots/ui/cloud-rank.png' });
// mở ☁️ và tạo mã
await A.locator('#cloudbtn').tap();
await A.waitForTimeout(150);
await A.locator('#panelR button', { hasText: 'Tạo mã' }).tap();
await A.waitForSelector('#panelR .code');
const code = (await txt(A, '#panelR .code')).replace(/\s/g, '');
out.code = code;
await A.screenshot({ path: '.shots/ui/cloud-code.png' });

// ---- máy B: chưa có gì → mở ☁️ (vào game bằng nhân vật tạm), nhập mã
const B = await phone('B');
await B.goto(GAME);
await B.waitForSelector('#create button');
await B.locator('#create button').last().click();
await ready(B);
out.B_before = await B.evaluate(() => window.__game.player.name);
await B.evaluate(() => window.__game.ui.close());
await B.locator('#cloudbtn').tap();
await B.waitForTimeout(150);
await B.fill('#panelR .coderow input', code.toLowerCase());
await B.locator('#panelR .coderow button').tap();
out.B_arm = await txt(B, '#panelR .coderow button');
await Promise.all([B.waitForEvent('load'), B.locator('#panelR .coderow button').tap()]);
await B.waitForSelector('#create button');
out.B_continue = await txt(B, '#create button');
await B.locator('#create button').first().click();
await ready(B);
out.B_after = await B.evaluate(() => { const P = window.__game.player; return { name: P.name, gold: P.gold, lvl: P.level }; });

// ---- A còn giữ bản cũ (tài khoản A giờ trống): A chơi tiếp → lần đẩy sau là "lần đầu" của tài khoản trống
// ---- xung đột thật: B chơi + đẩy; rồi một máy C dùng cùng tài khoản (copy phiên của B) chơi bản cũ và đẩy
await fetch(API + '/__admin/age?min=2');
await B.evaluate(async () => { const G = window.__game; G.player.gold = 5555; G.save(); G.cloud.lastPush = 0; await G.cloud.push(); });
out.B_push = await B.evaluate(() => ({ st: window.__game.cloud.status, rev: window.__game.cloud.rev }));
const sessB = await B.evaluate(() => ({ a: localStorage.getItem('lmdh_auth') }));
const C = await phone('C');
await C.goto(URL); // không bật cloud lúc đầu: tạo save cục bộ cũ hơn với rev cũ
await C.evaluate((s) => {
  localStorage.setItem('lmdh_auth', s.a);
  localStorage.setItem('lmdh_cloud', JSON.stringify({ rev: 1, at: 1 }));
  localStorage.setItem('lmdh_save', JSON.stringify({ cls: 'jian', name: 'Tân Máy A', level: 2, xp: 0, gold: 777, alloc: { str: 0, dex: 0, vit: 0, ene: 0 }, points: 5, spoints: 1, skills: {}, tree: 2, at: Date.now(), v: 1 }));
}, sessB);
await C.goto(GAME);
await C.waitForSelector('#create .sync-opt', { timeout: 30000 });
out.C_ask = await txt(C, '#create');
await C.screenshot({ path: '.shots/ui/cloud-ask.png' });
// chọn bản trên mạng → tải lại, có gold 5555
await Promise.all([C.waitForEvent('load'), C.locator('#create .sync-opt').first().click()]);
await C.waitForSelector('#create button');
out.C_continue = await txt(C, '#create button');

// ---- xung đột lúc đang chơi: B đẩy bản rev cũ sau khi C đã ghi
await C.locator('#create button').first().click();
await ready(C);
await fetch(API + '/__admin/age?min=2');
await C.evaluate(async () => { const G = window.__game; G.player.gold = 9999; G.save(); G.cloud.lastPush = 0; await G.cloud.push(); });
await fetch(API + '/__admin/age?min=2');
await B.evaluate(async () => { const G = window.__game; G.player.gold = 1; G.save(); G.cloud.lastPush = 0; await G.cloud.push(); });
out.B_conflict = await B.evaluate(() => ({ st: window.__game.cloud.status, remoteGold: window.__game.cloud.conflict?.data.gold, dot: document.getElementById('cloudbtn').classList.contains('dot') }));
await B.evaluate(() => { window.__game.ui.open.R = 'cloudPane'; window.__game.ui.render(); });
await B.screenshot({ path: '.shots/ui/cloud-conflict.png' });
out.B_pane = await txt(B, '#panelR');
await A.evaluate(async () => { const G = window.__game; G.player.gold = 42; G.save(); G.cloud.lastPush = 0; await G.cloud.push(); });
out.A_moved = await A.evaluate(() => window.__game.cloud.status);
out.saves = await (await fetch(API + '/__admin/saves')).json();
out.errs = errs;
console.log(JSON.stringify(out, null, 1));
await b.close();
