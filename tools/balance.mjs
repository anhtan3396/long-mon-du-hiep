// Đo cân bằng 6 phái: mỗi phái 1 nhân vật cùng cấp, cộng điểm theo kiểu phái, học võ, mặc đồ trắng cùng cấp,
// treo máy N giây ở vùng hợp cấp. Ghi: sát thương/phút, quái hạ/phút, số lần chết, lực chiến.
// Chạy: npx vite --port 4180 --strictPort &  BAL_LVL=20 BAL_SEC=150 node tools/balance.mjs [cls,cls]
import { chromium } from 'playwright-core';
const URL = process.env.BAL_URL || 'http://localhost:4180/';
const SEC = Number(process.env.BAL_SEC || 150);
const LVL = Number(process.env.BAL_LVL || 1);
const RAR = Number(process.env.BAL_RAR || 0); // độ hiếm đồ mặc thử: 0 trắng, 2 vàng
const MAP = process.env.BAL_MAP || (LVL < 6 ? 'desert_road' : LVL < 14 ? 'longmen_pass' : LVL < 24 ? 'huashan' : LVL < 34 ? 'kaifeng' : 'donghai');
const CLS = (process.argv[2] || 'jian,qiang,anqi,dao,quan,yao').split(',');
const b = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
async function one(cls) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForSelector('#create .cls');
  const names = { jian: 0, qiang: 1, anqi: 2, dao: 3, quan: 4, yao: 5 };
  await p.evaluate((i) => {
    document.querySelectorAll('#create .cls')[i].click();
    [...document.querySelectorAll('#create button')].at(-1).click();
  }, names[cls]);
  await p.waitForFunction(() => window.__game?.player && window.__game.ready, null, { timeout: 90000 });
  await p.waitForTimeout(800);
  await p.evaluate(
    async ({ LVL, MAP, RAR }) => {
      const G = window.__game;
      G.ui.close();
      const { makeItem } = await import('/js/items.js');
      const { BASES } = await import('/js/data/items.js');
      const { kindOf, autoAlloc, power } = await import('/js/gear.js');
      const { skillsOf } = await import('/js/data/classes.js');
      const P = G.player;
      P.level = LVL;
      P.points = 0;
      autoAlloc(P, (LVL - 1) * 5);
      P.spoints = LVL + Math.floor(LVL / 5);
      // học võ: lần lượt mọi chiêu theo cây, vòng tròn tới khi hết điểm
      for (let guard = 0; guard < 200 && P.spoints > 0; guard++) {
        const before = P.spoints;
        for (const S of skillsOf(P.cls)) if (P.spoints) G.addSkill(S.id);
        if (P.spoints === before) break;
      }
      // đồ trắng cùng cấp cho mọi ô
      const best = {};
      for (const [k, B] of Object.entries(BASES)) {
        if (B.lvl > LVL) continue;
        if (B.slot === 'weapon' && B.kind !== kindOf(P.cls)) continue;
        if (!best[B.slot] || B.lvl > BASES[best[B.slot]].lvl) best[B.slot] = k;
      }
      for (const [slot, k] of Object.entries(best))
        P.equip[slot] = makeItem(LVL, { rarity: RAR, base: k });
      P.recalc();
      await P.dress();
      P.life = P.maxLife;
      P.mana = P.maxMana;
      P.gold = 5000;
      P.tp = 20;
      G.auto.set.travel = false;
      G.auto.set.avoidBoss = true;
      window.__m = { kills: 0, dmg: 0, deaths: 0, casts: 0, basics: 0, power: power(P), life: P.maxLife, aspd: P.aspd, dodge: P.dodge, crit: P.crit };
      const cname = P.castId ? 'castId' : 'cast',
        cid = P[cname].bind(P);
      P[cname] = (...a) => {
        const ok = cid(...a);
        if (ok) window.__m.casts++;
        return ok;
      };
      const bas = P.basic.bind(P);
      P.basic = (...a) => {
        if (P.busy <= 0) window.__m.basics++;
        return bas(...a);
      };
      P.stuckN = 0;
      const on = G.daily.on.bind(G.daily);
      G.daily.on = (ev, n = 1) => {
        if (ev === 'kill') window.__m.kills++;
        return on(ev, n);
      };
      const died = G.died.bind(G);
      G.died = () => {
        window.__m.deaths++;
        died();
        setTimeout(async () => {
          await G.revive();
          setTimeout(() => window.__put && window.__put(), 500);
        }, 2500);
      };
      if (MAP !== G.mapId) await G.loadMap(MAP);
    },
    { LVL, MAP, RAR },
  );
  await p.waitForFunction(() => window.__game.enemies.some((e) => e.alive), null, { timeout: 30000 });
  await p.evaluate(() => {
    const g = window.__game;
    // cộng dồn sát thương người chơi gây ra
    const E = g.enemies[0].constructor.prototype,
      h = E.hurt;
    E.hurt = function (n, src, o) {
      const before = this.life;
      h.call(this, n, src, o);
      if (src === g.player) window.__m.dmg += Math.max(0, before - Math.max(0, this.life));
    };
    window.__put = () => {
      const P = g.player,
        W = g.world;
      const foes = g.enemies
        .filter((e) => e.alive && !e.boss)
        .sort((a, b) => Math.hypot(a.p.x - P.p.x, a.p.z - P.p.z) - Math.hypot(b.p.x - P.p.x, b.p.z - P.p.z));
      for (const e of foes)
        for (let r = 6; r <= 14; r += 2)
          for (let a = 0; a < 6.28; a += 0.5) {
            const x = e.p.x + Math.cos(a) * r,
              z = e.p.z + Math.sin(a) * r;
            if (W.walk(x, z) && !(W.inTown && W.inTown[Math.floor(z) * W.W + Math.floor(x)])) {
              P.p.set(x, 0, z);
              P.path = null;
              g.inTown = false;
              g.auto.toggle(true);
              g.auto.set.range = 80;
              return;
            }
          }
    };
    window.__put();
  });
  const t0 = Date.now();
  while (Date.now() - t0 < SEC * 1000) {
    await p.waitForTimeout(10000);
    await p.evaluate(() => {
      const g = window.__game;
      if (g.player.alive && !g.auto.on) window.__put();
    });
  }
  const m = await p.evaluate(() => ({ ...window.__m, stuck: window.__game.player.stuckN || 0, lvlEnd: window.__game.player.level }));
  const min = SEC / 60;
  await p.context().close();
  return {
    cls,
    lvl: LVL,
    map: MAP,
    power: m.power,
    life: m.life,
    aspd: +m.aspd.toFixed(2),
    dodge: Math.round(m.dodge),
    crit: Math.round(m.crit),
    dmgMin: Math.round(m.dmg / min),
    killMin: +(m.kills / min).toFixed(1),
    deaths: m.deaths,
    castPct: Math.round((100 * m.casts) / Math.max(1, m.casts + m.basics)),
    stuck: m.stuck,
    lvlUp: m.lvlEnd - LVL,
    errs: errs.slice(0, 2),
  };
}
const out = [];
const PAR = Number(process.env.BAL_PAR || 3);
for (let i = 0; i < CLS.length; i += PAR)
  out.push(...(await Promise.all(CLS.slice(i, i + PAR).map(one))));
console.log(JSON.stringify(out));
await b.close();
