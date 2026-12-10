// Kiểm tra chạm 2 lần trên điện thoại: chạy `npx vite preview --port 4179` rồi `node tools/tap-check.mjs http://localhost:4179/`
import { chromium, devices } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ ...devices['Galaxy S9+ landscape'], viewport: { width: 740, height: 360 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(process.argv[2]); await p.evaluate(() => localStorage.clear()); await p.reload();
await p.waitForSelector('#create button'); await p.locator('#create button').last().click();
await p.waitForFunction(() => window.__game?.player && !document.getElementById('hud').hidden, null, { timeout: 60000 });
await p.waitForTimeout(800);
const out = {};
out.emptySkills = await p.evaluate(() => [...document.querySelectorAll('#skills .slot')].map(s => getComputedStyle(s).display).join(','));
// ném 1 món đồ vào túi rồi mở hành trang
await p.evaluate(() => { const G = window.__game; G.ui.close(); for (const k of Object.keys(G.player.equip)) if (G.player.equip[k]) G.unequip(k); G.ui.toggle('inv', 'L'); window.__dbg = { eq: Object.keys(G.player.equip).filter(k=>G.player.equip[k]), inv: G.player.inv.filter(Boolean).length, cells: document.querySelectorAll('#panelL .grid .cell span').length, html: document.getElementById('panelL').innerHTML.length }; });
console.log(JSON.stringify(await p.evaluate(() => window.__dbg)));
const cell = async () => p.locator('#panelL .grid .cell').filter({ has: p.locator('span') }).first();
const before = await p.evaluate(() => JSON.stringify(Object.keys(window.__game.player.equip).filter(k => window.__game.player.equip[k])));
const n0 = await p.evaluate(() => window.__game.player.inv.filter(Boolean).length);
out.inv0 = n0;
const c = await cell(); await c.tap();
await p.waitForTimeout(200);
out.tip1 = await p.evaluate(() => ({ vis: !document.getElementById('tip').hidden, txt: document.getElementById('tip').innerText.slice(-80) }));
out.inv1 = await p.evaluate(() => window.__game.player.inv.filter(Boolean).length);
await (await cell()).tap(); await p.waitForTimeout(200);
out.inv2 = await p.evaluate(() => window.__game.player.inv.filter(Boolean).length);
out.tip2 = await p.evaluate(() => !document.getElementById('tip').hidden);
await p.evaluate(() => { const G = window.__game; for (const k of Object.keys(G.player.equip)) if (G.player.equip[k]) G.unequip(k); });
// tap một ô, rồi chạm ra chỗ khác → tooltip tắt
const c2 = await cell(); if (await c2.count()) { await c2.tap(); await p.waitForTimeout(100); await p.tap('#panelL h3'); await p.waitForTimeout(100); out.tipAfterOut = await p.evaluate(() => !document.getElementById('tip').hidden); }
out.equipH = await p.evaluate(() => getComputedStyle(document.querySelector('#panelL .eq')).height);
out.panelScroll = await p.evaluate(() => { const e = document.getElementById('panelL'); return e.scrollHeight + '/' + e.clientHeight; });
await p.screenshot({ path: '.shots/ui/tap-inv.png' });
await p.evaluate(() => { const G = window.__game; G.ui.untip(); for (const k of Object.keys(G.player.equip)) if (G.player.equip[k]) G.unequip(k); });
await (await cell()).tap(); await p.waitForTimeout(150);
await p.screenshot({ path: '.shots/ui/tap-tip.png' });
out.errs = errs;
console.log(JSON.stringify(out));
await b.close();
