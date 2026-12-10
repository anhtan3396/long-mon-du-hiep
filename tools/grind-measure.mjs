// Đo tốc độ cày thật: treo máy N giây, ghi số quái hạ/phút, kinh nghiệm/phút, bạc/phút, Huyền Thiết, cấp.
// Chạy: npx vite preview --port 4179 & GRIND_SECONDS=240 node tools/grind-measure.mjs http://localhost:4179/
import { chromium } from 'playwright-core';
const URL = process.argv[2] || 'http://localhost:4179/';
const SEC = Number(process.env.GRIND_SECONDS || 240);
const START_LVL = Number(process.env.GRIND_LVL || 1);
const b = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(URL);
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForSelector('#create button');
await p.locator('#create button').last().click();
await p.waitForFunction(() => window.__game?.player && window.__game.ready, null, { timeout: 60000 });
await p.waitForTimeout(800);
await p.evaluate(() => {
  const G = window.__game;
  G.ui.close();
  window.__m = { kills: 0, elite: 0, boss: 0, xp: 0, gold: 0, mat: 0, deaths: 0 };
  const on = G.daily.on.bind(G.daily);
  G.daily.on = (ev, n = 1) => {
    if (ev === 'kill') window.__m.kills++;
    if (ev === 'elite') window.__m.elite++;
    if (ev === 'boss') window.__m.boss++;
    if (ev === 'gold') window.__m.gold += n;
    return on(ev, n);
  };
  const P = G.player, gx = P.gainXp.bind(P);
  P.gainXp = (x) => { window.__m.xp += x; return gx(x); };
});
// treo máy trong thành không đi đâu → thả nhân vật ra ngoài thành, cạnh quái gần nhất (giống smoke.mjs)
await p.waitForFunction(() => window.__game.enemies.some((e) => e.alive), null, { timeout: 30000 });
await p.evaluate(() => {
  const g = window.__game, P = g.player, W = g.world;
  const foes = g.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.p.x - P.p.x, a.p.z - P.p.z) - Math.hypot(b.p.x - P.p.x, b.p.z - P.p.z));
  for (const e of foes)
    for (let r = 6; r <= 14; r += 2)
      for (let a = 0; a < 6.28; a += 0.5) {
        const x = e.p.x + Math.cos(a) * r, z = e.p.z + Math.sin(a) * r;
        if (W.walk(x, z) && !W.inTown[Math.floor(z) * W.W + Math.floor(x)]) {
          P.p.set(x, 0, z); P.path = null; g.inTown = false; return;
        }
      }
});
await p.waitForTimeout(500);
await p.evaluate(() => window.__game.auto.toggle(true));
const t0 = Date.now(), log = [];
while (Date.now() - t0 < SEC * 1000) {
  await p.waitForTimeout(30000);
  log.push(await p.evaluate(() => { const G = window.__game, P = G.player; if (!P.alive) window.__m.deaths++; if (!G.auto.on) G.auto.toggle(true); return { t: Math.round(performance.now() / 1000), lvl: P.level, map: G.mapId, ...window.__m, matNow: P.mat || 0 }; }));
}
const end = log[log.length - 1], min = SEC / 60;
console.log(JSON.stringify({ min, perMin: { kills: +(end.kills / min).toFixed(1), xp: Math.round(end.xp / min), gold: Math.round(end.gold / min), mat: +(end.matNow / min).toFixed(2) }, end, log: log.map((l) => `${l.lvl}@${l.map}:k${l.kills}`).join(' '), errs }, null, 1));
await b.close();
