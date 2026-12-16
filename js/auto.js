// 自動練功、自動撿寶: the hero plays itself. Each moment it decides, in order: drink a potion if low; go back to town to
// sell and restock if the pack is full or the red potions are gone; fight the nearest enemy in range (skills by the
// situation: area skills on crowds, ranged skills at a distance, poison on the unpoisoned); pick up the loot the
// settings want; open chests; otherwise walk on to the next camp within range of where it was switched on, and when a
// map is cleared, on to the next place - caves and maps not yet been to first, none too far above its level. A click on
// the ground takes the hero back by hand.
import { POTIONS } from './data/items.js';
import { MAPS } from './data/maps/index.js';
import { potion } from './items.js';
import { RANGED } from './actors.js';
import { skillDef } from './data/classes.js';
const at = (v, lvl) => (Array.isArray(v) ? v[0] + v[1] * (lvl - 1) : v);
import { compare, score, canWield } from './gear.js';
import { canRebirth, canKiep } from './rebirth.js';

export const AUTO_DEFAULT = {
  ver: 2,
  range: 28,
  travel: true,
  gap: 2,
  hp: 45,
  mp: 25,
  skills: [true, true, true, true, true, true],
  extra: true, // dùng cả võ học đã học mà chưa đặt lên thanh
  style: 'all', // all: dồn chiêu · mid: cân bằng · save: tiết kiệm nội lực
  avoidBoss: true,
  advance: true,
  stash: true,
  loot: {
    gold: true,
    potion: true,
    r0: true,
    r1: true,
    r2: true,
    r3: true,
    r4: true,
    pet: true,
    gem: true,
  },
  petFirst: true, // thấy linh thú rơi thì bỏ đánh, chạy nhặt trước
  sellFull: true,
  forgeTo: 10, // mục tiêu của nút "Cường hóa tất cả"
  autoForge: false, // về thành tiếp tế thì tự cường hóa tất cả tới forgeTo (chừa bạc mua thuốc)
  autoMergeGem: true, // đủ 3 viên cùng loại cùng cấp thì tự ghép (chừa bạc mua thuốc)
  autoGem: true, // tự khảm + phân phối ngọc vào các ô trang bị cho lực chiến cao nhất
  refill: true,
  sell: { r0: true, r1: true, worse: true, worseAll: false, keepSet: true, pet: false },
  autoStat: false,
  autoEquip: true, // nhặt được đồ mạnh hơn thì tự mặc
  preferSet: false, // ưu tiên mặc đồ bộ (gom đủ bộ dù từng món hơi yếu hơn)
  autoRebirth: false, // đủ cấp + đủ bạc thì tự chuyển sinh, rồi về Hoàng Mạc Cổ Đạo cày lại
  climb: -1, // (13/12) tự cưỡi ngựa lên thành cấp cao hơn: -1 tắt; 0 đủ cấp là đi; n: hơn cấp thành n cấp mới đi
};
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Auto {
  constructor(g) {
    this.g = g;
    this.on = false;
    this.set = structuredClone(AUTO_DEFAULT);
    this.think = 0;
    this.drinkT = 0;
    this.state = 'field';
    this.stuck = { t: 0, x: 0, z: 0 };
    this.skip = new Map();
    this.chase = null;
  }
  load(s) {
    if (!s) return;
    this.set = {
      ...structuredClone(AUTO_DEFAULT),
      ...s,
      loot: { ...AUTO_DEFAULT.loot, ...(s.loot || {}) },
      sell: { ...AUTO_DEFAULT.sell, ...(s.sell || {}) },
    };
    if (s.ver !== 2) {
      this.set.loot = { ...AUTO_DEFAULT.loot };
      this.set.stash = true;
      this.set.ver = 2;
    }
  } // (older saves: pick up everything)
  toggle(v = !this.on) {
    const g = this.g,
      P = g.player;
    this.on = v && P && P.alive;
    this.state = g.inTown && g.returnPortal ? 'leave' : 'field';
    this.travelTo = null;
    if (this.on) {
      this.anchor = { x: P.p.x, z: P.p.z };
      if (g.inTown && !g.returnPortal) this.anchor = null;
      g.say('Treo máy: Bật');
      if (g.touch) document.getElementById('autotag').textContent = 'Đang treo máy · chạm để dừng';
    } else {
      g.say('Treo máy: Tắt');
    }
    g.ui.autoState(this.on);
  }
  // just arrived on a map (by an exit or a portal): start afresh where we stand
  arrive() {
    this.travelTo = null;
    this.skip.clear();
    this.chase = null;
    if (this.on && this.state === 'field')
      this.anchor = { x: this.g.player.p.x, z: this.g.player.p.z };
  }
  stop(why) {
    if (!this.on) return;
    this.on = false;
    this.g.ui.autoState(false);
    if (why) this.g.say(why);
  }
  update(dt) {
    const g = this.g,
      P = g.player,
      S = this.set;
    if (!this.on || !P || !g.ready) return;
    if (!P.alive) return this.stop();
    this.drinkT -= dt;
    this.think -= dt;
    // potions first, whatever else is going on
    if (this.drinkT <= 0 && P.life < (P.maxLife * S.hp) / 100) {
      const i = P.belt.findIndex((b) => b && b.kind === 'hp' && b.n > 0);
      if (i >= 0) {
        g.usePotion(i);
        this.drinkT = 1.2;
      }
    }
    if (this.drinkT <= 0 && P.mana < (P.maxMana * S.mp) / 100) {
      const i = P.belt.findIndex((b) => b && b.kind === 'mp' && b.n > 0);
      if (i >= 0) {
        g.usePotion(i);
        this.drinkT = 1.2;
      }
    }
    if (this.think > 0) return;
    this.think = 0.2;
    // tự chuyển sinh: chỉ khi không đang bị đánh, và không đang đi dở cổng/dịch chuyển
    if (
      S.autoRebirth &&
      !g.travelling &&
      !this.fighting(12) &&
      (canRebirth(P).ok || canKiep(P).ok)
    ) {
      g.autoRebirth();
      return;
    }
    if (this.state !== 'field') return this.townTrip();
    // tự lên bản đồ cao hơn khi đủ cấp (cưỡi ngựa tới thành), kiểm tra mỗi ~3 giây
    if (S.climb >= 0 && !g.travelling && (this.climbT = (this.climbT || 0) - 1) <= 0) {
      this.climbT = 15;
      const to = this.climbTarget();
      // chờ lúc hết đánh nhau mới đi; hầm đông quái đánh liên tục thì chờ tối đa 15 giây rồi đi luôn
      if (!to) this.climbWait = null;
      else if (this.climbWait == null) this.climbWait = g.time;
      if (to && (!this.fighting(10) || g.time - this.climbWait > 15)) {
        this.climbWait = null;
        g.autoClimb(to);
        return;
      }
    }
    // home to sell and restock?
    const full = P.inv.indexOf(null) < 0,
      noRed = g.potionCount('hp') === 0;
    if (((full && S.sellFull) || (noRed && S.refill)) && !this.fighting(6)) {
      if (g.inTown) {
        this.state = 'shop';
        return;
      }
      if (P.tp > 0) {
        g.townPortal();
        this.state = 'shop';
        return;
      }
      if (full) return this.stop('Túi đồ đầy mà không còn Hồi Thành Phù');
    }
    if (g.inTown && !this.anchor) return this.stop('Hãy ra ngoài thành rồi mới bật treo máy');
    // anything chased too long without getting anywhere (out of reach behind rocks) is left alone a while
    for (const [k, t] of this.skip) if (g.time > t) this.skip.delete(k);
    const giveUp = (obj, life, limit) => {
      const c = this.chase;
      if (!c || c.obj !== obj) {
        this.chase = { obj, t: g.time, life };
        return false;
      }
      if (life !== c.life) {
        c.life = life;
        c.t = g.time;
        return false;
      }
      if (g.time - c.t > limit) {
        this.skip.set(obj, g.time + 20);
        this.chase = null;
        P.order = null;
        return true;
      }
      return false;
    };
    // ưu tiên nhặt linh thú: thấy rơi là chạy tới nhặt ngay, kể cả đang đánh
    const pt = S.petFirst !== false && this.petTarget();
    if (pt && !giveUp(pt, 0, 10)) {
      if (!(P.order && P.order.loot === pt)) {
        this.goLoot(pt);
        P.order.loot = pt;
      }
      return;
    }
    // loot lying right here first, even in a fight (a step or two)
    const close = this.lootTarget(4);
    if (close && !giveUp(close, 0, 4)) {
      if (!(P.order && P.order.loot === close)) {
        this.goLoot(close);
        P.order.loot = close;
      }
      return;
    }
    // a chest close by
    const ch = this.chestTarget(this.set.range + 6);
    if (ch && !this.fighting(5) && !giveUp(ch, 0, 8)) {
      if (!(P.order && P.order.chest === ch)) {
        g.walkUse(ch, () => g.openChest(ch), 1.6);
        P.order.chest = ch;
      }
      return;
    }
    // fight
    const e = this.pick();
    if (e && !giveUp(e, e.life, 8)) return this.fight(e);
    // loot
    const it = this.lootTarget();
    if (it && !giveUp(it, 0, 6)) {
      if (!(P.order && P.order.loot === it)) {
        this.goLoot(it);
        P.order.loot = it;
      }
      return;
    }
    // move on
    this.explore(dt);
  }
  fighting(r) {
    const P = this.g.player;
    return this.g.enemies.some((e) => e.alive && e.state === 'hunt' && near(e.p, P.p) < r);
  }
  // the nearest enemy worth fighting: in range of the anchor, or already coming at us
  pick() {
    const g = this.g,
      P = g.player,
      A = this.anchor || P.p,
      R = this.set.range;
    let best = null,
      bd = 1e9;
    for (const e of g.enemies) {
      if (!e.alive || e.near === false || this.skip.has(e)) continue;
      const d = near(e.p, P.p);
      if ((e.boss || e.hero != null) && this.avoidB && e.state !== 'hunt') continue;
      if (near(e.p, A) > R + 6 && !(e.state === 'hunt' && d < 10)) continue;
      const w = d - (e.state === 'hunt' ? 3 : 0);
      if (w < bd) {
        bd = w;
        best = e;
      }
    }
    return best;
  }
  // the skills the hero may use by itself: those on the bar (unless switched off), then any other learned skill
  usable() {
    const P = this.g.player,
      out = [];
    const ok = (id) => {
      const S = id && P.skill(id);
      return S && S.type !== 'passive' && P.lvl(id) ? S : null;
    };
    P.bar.forEach((id, i) => {
      const S = ok(id);
      if (S && this.set.skills[i] !== false) out.push(S);
    });
    if (this.set.extra !== false)
      for (const id of Object.keys(P.skills || {}))
        if (!P.bar.includes(id)) {
          const S = ok(id);
          if (S) out.push(S);
        }
    return out;
  }
  // đánh: còn nội lực thì dùng chiêu, chỉ đánh tay khi hết nội lực hoặc mọi chiêu đang hồi.
  // Mỗi lần chọn chiêu có điểm cao nhất theo tình huống (đông quái ưu tiên diện rộng, máu thấp ưu tiên hồi/thoát).
  fight(e) {
    const P = this.g.player;
    if (this.tryCast(e)) return;
    if (!(P.order && P.order.type === 'attack' && P.order.e === e)) {
      P.order = { type: 'attack', e };
      P.path = null;
    }
  }
  // chọn và dùng chiêu tốt nhất lúc này; Player cũng gọi hàm này ngay trước mỗi đòn đánh tay khi treo máy,
  // để đòn đánh tay không chen trước chiêu giữa hai nhịp suy nghĩ (trước đây U Minh Giáo chỉ ~40% đòn là chiêu)
  tryCast(e) {
    const g = this.g,
      P = g.player,
      d = near(e.p, P.p);
    if (P.busy <= 0.05 && P.stun <= 0) {
      const crowd = g.enemies.filter((o) => o.alive && near(o.p, P.p) < 4.5).length,
        crowdAt = (q, r) => g.enemies.filter((o) => o.alive && near(o.p, q.p) < r).length,
        seen = g.world.clear(P.p.x, P.p.z, e.p.x, e.p.z),
        low = P.life < P.maxLife * 0.4,
        style = this.set.style || 'all',
        // giữ lại nội lực: Cân bằng giữ 15%, Tiết kiệm giữ 40%; chiêu hồi máu/thoát thân không bị giữ
        keep = P.maxMana * (style === 'save' ? 0.4 : style === 'mid' ? 0.15 : 0),
        big = e.boss || e.champion;
      let best = null,
        bestV = 0;
      const M = P.mainSkill();
      for (const S of this.usable()) {
        if (M && S.id === M.id) continue; // (chiêu chủ lực: Player tự đánh lặp lại, không xét ở đây)
        if ((P.cds[S.id] || 0) > 0) continue;
        const cost = P.manaCost(S),
          rescue = S.type === 'heal' || S.type === 'blink';
        if (P.mana < cost + (rescue ? 0 : keep)) continue;
        const lvl = P.lvl(S.id),
          mult = S.dmg ? S.dmg[0] + S.dmg[1] * (lvl - 1) : 0;
        let v = 0;
        if (S.type === 'aoe') {
          const r = (S.radius || 3) + 0.5,
            n = crowdAt(P, r);
          if (d < r) v = mult * Math.max(1, n) * (n >= 2 ? 1.3 : 0.9);
        } else if (S.type === 'cone') {
          const n = crowdAt(P, (S.radius || 3) + 0.5);
          if (d < (S.radius || 3) + 0.3) v = mult * Math.max(1, Math.min(n, 4)) * 1.1;
        } else if (S.type === 'line') {
          if (seen && d < S.length + 0.5) v = mult * (1 + Math.min(crowd, 3) * 0.2);
        } else if (S.type === 'proj') {
          if (seen && d < S.range * 0.9) {
            const hits = S.ring
              ? Math.max(1, crowdAt(P, S.range * 0.6))
              : Math.max(1, Math.min(S.count || 1, crowd || 1));
            v = mult * hits;
            // độc: con chưa trúng độc thì ưu tiên; đã trúng độc vẫn dùng như chiêu thường (trước đây = 0 → đánh tay)
            if (S.poison) v = e.poison ? mult * hits * 0.8 : at(S.poison, lvl) * 1.5 + mult;
          }
        } else if (S.type === 'rain') {
          if (seen && d < S.range)
            v = mult * (S.ticks || 4) * 0.5 * Math.max(1, crowdAt(e, S.radius || 3));
        } else if (S.type === 'dash') {
          if (seen && d > 2.5 && d < (S.dist || 6) + 1) v = mult * 1.2 + (d > 5 ? 1 : 0);
          else if (seen && d <= 2.5 && mult > 0) v = mult * 0.6; // lướt xuyên qua cũng gây thương tích
        } else if (S.type === 'blink') {
          if (low && crowd >= 1) v = 50;
        } else if (S.type === 'buff') {
          if (!P.buffs[S.id] && d < 10) v = big ? 8 : 5;
        } else if (S.type === 'heal') {
          if (P.life < P.maxLife * 0.6) v = low ? 60 : 6;
        } else if (S.type === 'summon') {
          if (!g.allies.some((a) => a.alive && a.skill === S.id) && d < 15) v = 7;
        }
        if (v > bestV) {
          bestV = v;
          best = S;
        }
      }
      if (best) {
        const tx = best.type === 'blink' ? P.p.x - (e.p.x - P.p.x) : e.p.x,
          tz = best.type === 'blink' ? P.p.z - (e.p.z - P.p.z) : e.p.z;
        if (P.castId(best.id, tx, tz)) {
          this.casts = (this.casts || 0) + 1;
          return true;
        }
      }
    }
    return false;
  }
  // đi nhặt: không có linh thú thì tự nhặt; có linh thú thì chỉ đi lại gần cho món lọt vào tầm, linh thú hút về
  goLoot(it) {
    const g = this.g;
    if (g.pet && this.canTake(it)) g.walkUse(it, () => {}, Math.max(2, g.pet.range() - 2));
    else g.walkUse(it, () => g.pickUp(it), 1.2);
  }
  wants(it) {
    const L = this.set.loot;
    if (it.gold || it.mat) return L.gold;
    if (it.gem) return L.gem !== false;
    if (it.item.potion) return L.potion;
    if (it.item.pet) return L.pet !== false;
    return L['r' + it.item.rarity];
  }
  // linh thú nằm dưới đất gần nhất (trong vùng treo máy)
  petTarget() {
    const g = this.g,
      P = g.player;
    let best = null,
      bd = this.set.range + 20;
    for (const it of g.items) {
      if (!it.item || !it.item.pet || this.skip.has(it) || !this.wants(it)) continue;
      const d = near(it, P.p);
      if (g.pet && d < g.pet.range() - 1) continue; // (đã trong tầm linh thú, nó tự hút)
      if (d < bd) ((bd = d), (best = it));
    }
    return best;
  }
  // món nhặt được không (theo cài đặt Nhặt những gì + túi/thắt lưng còn chỗ); dùng chung cho người và linh thú
  canTake(it) {
    const P = this.g.player,
      full = P.inv.indexOf(null) < 0;
    if (!this.wants(it)) return false;
    if (full && it.item && !it.item.potion && !it.item.pet) return false;
    if (
      it.item &&
      it.item.potion &&
      it.item.potion !== 'tp' &&
      !this.beltRoom(it.item.potion) &&
      !P.inv.some((x) => x && x.potion === it.item.potion) &&
      full
    )
      return false;
    return true;
  }
  lootTarget(within = null) {
    const g = this.g,
      P = g.player,
      full = P.inv.indexOf(null) < 0,
      // có linh thú: món nằm trong tầm của nó thì để nó nhặt, người cứ đánh tiếp
      petR = g.pet ? g.pet.range() : 0;
    let best = null,
      bd = within || this.set.range + 12;
    for (const it of g.items) {
      if (!this.wants(it) || this.skip.has(it)) continue;
      if (petR && near(it, P.p) < petR - 1) continue; // (trong tầm linh thú: nó hút, người không nhặt)
      if (full && it.item && !it.item.potion && !it.item.pet) continue;
      if (
        it.item &&
        it.item.potion &&
        it.item.potion !== 'tp' &&
        !this.beltRoom(it.item.potion) &&
        !P.inv.some((x) => x && x.potion === it.item.potion) &&
        full
      )
        continue;
      const d = near(it, P.p);
      if (d < bd && (!this.anchor || near(it, this.anchor) < this.set.range + 10)) {
        bd = d;
        best = it;
      }
    }
    return best;
  }
  chestTarget(r) {
    const g = this.g,
      P = g.player,
      A = this.anchor || P.p;
    let best = null,
      bd = 1e9;
    for (const c of g.world.chests) {
      if (c.opened || this.skip.has(c) || near(c, A) > r) continue;
      const d = near(c, P.p);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }
  // the way on from a cleared map: a place not yet been to, then one not cleared this time; not more than `gap` levels up
  pickExit() {
    const g = this.g,
      P = g.player,
      done = (id) => g.mapState[id] && g.mapState[id].done;
    let best = null,
      bs = 1e9;
    // trong Thông Thiên Tháp: chỉ đi lên tầng (cổng mở sau khi hạ Thủ Tháp), không tự ra khỏi tháp
    if (g.world.def.tower) return g.world.exits.find((x) => x.floor) || null;
    const inside = !!g.world.def.style; // (from a cave any way out will do: it leads back to more places)
    for (const ex of g.world.exits) {
      if (!inside && (ex.level || 0) > P.level + this.set.gap) continue;
      if (!g.canEnter(ex.to)) continue; // (13/12: không vào bản đồ cấp cao hơn mình)
      const sc = !P.visited.includes(ex.to) ? 0 : !done(ex.to) ? 1000 : inside ? 1e5 : -1;
      if (sc < 0) continue;
      if (sc + near(ex, P.p) < bs) {
        bs = sc + near(ex, P.p);
        best = ex;
      }
    }
    return best;
  }
  // bản đồ nên lên tiếp (mọi bản đồ luyện công: thành và hầm/mộ, không tính tháp): cấp cao nhất mà
  // nhân vật đã đủ (trừ biên climb), cao hơn bản đồ đang đứng; cùng cấp thì chọn nơi gần nhất (ít trạm).
  climbTarget() {
    const g = this.g,
      P = g.player,
      cur = MAPS[g.mapId];
    if (!cur || g.world.def.tower || g.mapId === 'tower') return null;
    const lim = P.level - Math.max(0, this.set.climb || 0);
    let best = null;
    for (const M of Object.values(MAPS)) {
      if (M.id === 'tower' || M.tower || M.level > lim || M.level <= (cur.level || 1)) continue;
      if (!g.canEnter(M.id) || !M.region) continue;
      if (
        !best ||
        M.level > best.level ||
        (M.level === best.level && g.hops(cur.region, M.region) < g.hops(cur.region, best.region))
      )
        best = M;
    }
    if (!best) return null;
    if (P.gold < 15 * g.hops(cur.region, best.region)) return null; // (thiếu lộ phí: thôi)
    return best.id;
  }
  // né thủ lĩnh (trừ trong Thông Thiên Tháp: phải hạ Thủ Tháp mới lên tầng được)
  get avoidB() {
    return this.set.avoidBoss && !this.g.world?.def.tower;
  }
  beltRoom(kind) {
    return this.g.player.belt.some((b) => b && b.kind === kind); // (thắt lưng không giới hạn số bình)
  }
  // nothing to fight or pick up: the nearest camp not yet visited in range, else somewhere new in range
  explore(dt) {
    const g = this.g,
      P = g.player,
      A = this.anchor || P.p,
      R = this.set.range;
    if (this.travelTo && !(P.order && P.order.travel)) {
      P.order = {
        type: 'move',
        x: this.travelTo.x,
        z: this.travelTo.z,
        dirty: true,
        explore: true,
        travel: true,
      };
      P.path = null;
      return;
    }
    const o = P.order;
    if (o && o.type === 'move' && o.explore) {
      // keep going, unless stuck
      this.stuck.t += 0.2;
      if (near(P.p, this.stuck) > 0.8) {
        this.stuck = { t: 0, x: P.p.x, z: P.p.z };
      }
      if (this.stuck.t < 3) return;
    }
    this.stuck = { t: 0, x: P.p.x, z: P.p.z };
    let goal = null,
      bd = 1e9;
    for (const pk of g.world.packs) {
      if (pk.spawned || ((pk.boss || pk.hero != null) && this.avoidB) || near(pk, A) > R) continue;
      const d = near(pk, P.p);
      if (d < bd) {
        bd = d;
        goal = pk;
      }
    }
    if (!goal && this.set.advance) {
      // all clear here: on to the nearest camp left anywhere on the map
      for (const pk of g.world.packs) {
        if (pk.spawned || ((pk.boss || pk.hero != null) && this.avoidB)) continue;
        const d = near(pk, P.p);
        if (d < bd) {
          bd = d;
          goal = pk;
        }
      }
      if (!goal) {
        const c = this.chestTarget(1e9);
        if (c) goal = c;
      } // chests left anywhere
      if (goal) {
        this.anchor = { x: goal.x, z: goal.z };
        if (!goal.chest) g.say('Chỗ này đã dọn xong, tiến tới chỗ tiếp theo');
      } else if (!g.enemies.some((e) => e.alive && !((e.boss || e.hero != null) && this.avoidB))) {
        (g.mapState[g.mapId] = g.mapState[g.mapId] || {}).done = true;
        const ex = this.set.travel && this.pickExit();
        if (!ex)
          return this.stop(
            this.avoidB
              ? 'Đã dọn hết quái thường (chừa thủ lĩnh cho ngươi), quanh đây hết chỗ mới để đi'
              : 'Bản đồ này đã dọn xong, gần đây cũng không còn nơi mới để đi',
          );
        this.travelTo = ex;
        g.say(`Chỗ này đã dọn xong, đi tới ${ex.name}`);
        P.order = { type: 'move', x: ex.x, z: ex.z, dirty: true, explore: true, travel: true };
        P.path = null;
        return;
      }
    }
    if (!goal)
      for (let t = 0; t < 20; t++) {
        const a = Math.random() * 6.28,
          r = Math.random() * R,
          x = A.x + Math.cos(a) * r,
          z = A.z + Math.sin(a) * r;
        if (g.world.walk(x, z) && !g.world.inTown[Math.floor(z) * g.world.W + Math.floor(x)]) {
          goal = { x, z };
          break;
        }
      }
    if (goal) {
      P.order = { type: 'move', x: goal.x, z: goal.z, dirty: true, explore: true };
      P.path = null;
    }
  }
  afterShop() {
    const P = this.g.player;
    return this.set.stash && P.inv.some((it) => it && !it.potion && it.rarity >= 2)
      ? 'stash'
      : 'leave';
  }
  // the trip home: to the shopkeeper, sell, restock, (the smith for gems), back through the portal
  townTrip() {
    const g = this.g,
      P = g.player,
      S = this.set;
    if (this.state === 'shop') {
      const shop = g.npcs.find((n) => n.role === 'shop');
      if (!shop) {
        this.state = 'leave';
        return;
      }
      if (near(shop.p, P.p) > 2.4) {
        if (!(P.order && P.order.type === 'use')) g.walkUse(shop.p, () => {}, 2.2);
        return;
      }
      let sold = 0;
      const base = score(P);
      P.inv.forEach((it, i) => {
        if (!it || it.potion || it.lock) return;
        // bán theo độ hiếm đã chọn; thêm: đồ Lam trở xuống mà yếu hơn đồ đang mặc / không mặc được
        // worseAll: bán cả đồ Vàng/Hoàng kim yếu hơn; keepSet: không bao giờ bán đồ bộ (lục)
        if (it.rarity === 4 && S.sell.keepSet !== false) return;
        if (it.pet) {
          // linh thú: chỉ bán khi bật "Bán linh thú trong hành trang" (con đang mang theo không nằm trong túi)
          if (S.sell.pet) (g.sell(i), sold++);
          return;
        }
        const weak = !canWield(P.cls, it) || compare(P, it, base) === -1,
          bad = weak && ((S.sell.worse && it.rarity <= 1) || S.sell.worseAll);
        if (S.sell['r' + it.rarity] || bad) {
          g.sell(i);
          sold++;
        }
      });
      let bought = 0;
      for (let k = 0; k < 40 && P.gold >= POTIONS.hp.value && g.potionCount('hp') < 30; k++) {
        g.buy(potion('hp'), POTIONS.hp.value);
        bought++;
      }
      for (let k = 0; k < 20 && P.gold >= POTIONS.mp.value && g.potionCount('mp') < 15; k++) {
        g.buy(potion('mp'), POTIONS.mp.value);
        bought++;
      }
      while (P.tp < 2 && P.gold >= POTIONS.tp.value) g.buy(potion('tp'), POTIONS.tp.value);
      g.say(`Tự tiếp tế: bán ${sold} món, mua ${bought} bình thuốc`);
      // tự cường hóa: chừa 2000 lượng + tiền thuốc cho lần sau
      if (S.autoForge) g.forgeAll(S.forgeTo || 10, 2000 + P.level * 20, true);
      this.state = g.gemWork() ? 'smith' : this.afterShop();
      return;
    }
    // ghé Thợ rèn: tự ghép / tự khảm ngọc chỉ làm được ở đây
    if (this.state === 'smith') {
      const sm = g.npcs.find((n) => n.role === 'smith');
      if (!sm) {
        this.state = this.afterShop();
        return;
      }
      if (near(sm.p, P.p) > 2.6) {
        if (!(P.order && P.order.type === 'use')) g.walkUse(sm.p, () => {}, 2.2);
        return;
      }
      g.gemSig = null;
      g.gemT = 0;
      g.autoGems();
      this.state = this.afterShop();
      return;
    }
    if (this.state === 'stash') {
      // the good things into the storehouse
      const chest = g.npcs.find((n) => n.role === 'stash');
      if (!chest) {
        this.state = 'leave';
        return;
      }
      if (near(chest.p, P.p) > 2.2) {
        if (!(P.order && P.order.type === 'use')) g.walkUse(chest.p, () => {}, 2);
        return;
      }
      const n = g.stashRare();
      g.say(`Đã cất vào kho ${n} món`);
      this.state = 'leave';
      return;
    }
    if (this.state === 'leave') {
      const R = g.returnPortal;
      if (!R) {
        this.state = 'field';
        if (!this.anchor) this.stop('Hãy ra ngoài thành rồi mới bật treo máy');
        return;
      }
      if (!(P.order && P.order.type === 'use'))
        g.walkUse(
          R,
          () => {
            g.usePortal();
            this.state = 'field';
          },
          1.2,
        );
    }
  }
}
