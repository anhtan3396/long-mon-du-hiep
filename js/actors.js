// The living things: the player, the enemies (with their AI) and the townsfolk, each a rig Character with a body and
// a mind. Also the skills (what each type of skill does when cast) and taking damage.
import * as THREE from 'three';
import { Character } from './rig/rig.js?v=1';
import { weaponDef, WEAPONS } from './rig/weapons.js?v=1';
import { becomeMonster, MONSTERS } from './rig/monsters.js?v=1';
import { CLASSES, xpFor } from './data/classes.js?v=1';
import { ENEMIES, AFFIXES } from './data/enemies.js?v=1';
import { totals, rollDrops } from './items.js?v=1';

export const RANGED = new Set(['anqi', 'shan']);
const dur = (g, clip) => (g.lib.clips[clip] || g.lib.clips.Idle_Loop).duration;
const dist = (a, b) => Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);

export class Actor {
  constructor(g, ch) { this.g = g; this.ch = ch; this.root = ch.root; this.p = ch.root.position; this.alive = true; this.face = 0; this.radius = 0.45; this.busy = 0; this.events = []; this.stun = 0; this.slowT = 0; this.poison = null; this.animName = null; }
  anim(name, { once = false, speed = 1, force = false } = {}) { if (!force && !once && this.animName === name) return; this.animName = once ? null : name; this.ch.play(name, { once, speed, fade: 0.15 }); }
  lookAt(x, z) { this.face = Math.atan2(x - this.p.x, z - this.p.z); }
  after(t, fn) { this.events.push({ t, fn }); }
  // play a clip once as an action: busy (no moving) for most of it
  act(clip, speed = 1, hold = 0.85) { const d = dur(this.g, clip) / speed; this.anim(clip, { once: true, speed }); this.busy = d * hold; return d; }
  tick(dt) {
    for (const e of this.events) e.t -= dt; const due = this.events.filter((e) => e.t <= 0); this.events = this.events.filter((e) => e.t > 0); for (const e of due) if (this.alive) e.fn();
    this.busy -= dt; this.stun -= dt; this.slowT -= dt;
    if (this.poison && this.alive) { const P = this.poison; P.t -= dt; P.acc += P.dps * dt; if (P.acc >= 1) { const n = Math.floor(P.acc); P.acc -= n; this.hurt(n, P.src, { poison: true }); } if (P.t <= 0) this.poison = null; }
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 14);
  }
  // a step towards (x, z); true once there
  stepTo(x, z, speed, dt) {
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz); if (d < 0.1) return true;
    const s = Math.min(d, speed * dt); this.g.world.slide(this.p, (dx / d) * s, (dz / d) * s, 0.3); this.face = Math.atan2(dx, dz); return d <= s + 0.05;
  }
  // follow a path (list of points) at speed; true when its end is reached
  follow(speed, dt) { if (!this.path || !this.path.length) return true; const q = this.path[0]; if (this.stepTo(q.x, q.z, speed, dt)) this.path.shift(); return !this.path.length; }
}

// ---------------------------------------------------------------- the player
export class Player extends Actor {
  constructor(g, ch, save) {
    super(g, ch); Object.assign(this, save); this.C = CLASSES[this.cls]; this.combo = 0; this.cds = {}; this.order = null; this.regenAcc = 0;
    this.recalc(); this.life = Math.min(save.life ?? this.maxLife, this.maxLife); this.mana = Math.min(save.mana ?? this.maxMana, this.maxMana); this.radius = 0.4;
  }
  recalc() {
    const t = (this.t = totals(this.equip)), C = this.C;
    for (const k of ['str', 'dex', 'vit', 'ene']) this[k] = C.stats[k] + this.alloc[k] + (t[k] || 0);
    this.maxLife = Math.round(C.life + this.vit * 3 + (this.level - 1) * 4 + t.life); this.maxMana = Math.round(C.mana + this.ene * 2 + (this.level - 1) * 1.5 + t.mana);
    this.def = t.def + Math.floor(this.dex / 4); this.speed = 5.4 * (1 + t.move / 100); this.aspd = 1 + t.aspd / 100;
    const w = this.equip.weapon; this.wdmg = w ? w.dmg : [1, 3]; this.kind = w ? w.kind : 'none';
    this.life = Math.min(this.life ?? this.maxLife, this.maxLife); this.mana = Math.min(this.mana ?? this.maxMana, this.maxMana);
  }
  // a damage roll: weapon damage, the class's stat, the items, sometimes a critical
  roll(mult = 1, stat = this.C.basic.stat) {
    const [a, b] = this.wdmg; let d = (a + Math.random() * (b - a)) * (1 + this[stat] * 0.012 + this.t.dmgPct / 100) * mult + this.t.fire * mult * 0.6;
    const crit = Math.random() < 0.05 + this.dex * 0.0012; if (crit) d *= 1.8; return { d: Math.max(1, Math.round(d)), crit };
  }
  // the paper doll: the class's clothes, replaced by whatever is worn, dyed as the items are; the weapon in hand
  async dress() {
    const L = this.C.look, ch = this.ch, pre = this.sex === 'female' ? 'Female_' : 'Male_';
    const fix = (f) => (f && this.sex === 'female' ? f.replace('Ranger_Feet_Boots', 'Ranger_Feet').replace('Acc_Pauldron', 'Acc_Pauldrons') : f);
    for (const slot of ['head', 'body', 'acc', 'arms', 'legs', 'feet']) {
      const it = this.equip[slot], file = it ? it.look : L[slot];
      await ch.wear(slot, file ? [pre + fix(file)] : []);
      ch.dyes[slot].value.set(...((it && it.dye) || (L.dye && L.dye[slot]) || [0, 0, 1]));
    }
    await ch.setHair(this.equip.head || L.head ? null : this.hair); ch.hairDye.value.set(...(this.hairDye || [2, 0, 1]));
    ch.setSkin(this.skin || null);
    ch.setWeapon(weaponDef(this.kind === 'none' ? 'none' : this.kind));
    this.stance = (WEAPONS[this.kind] || WEAPONS.none).stance; this.animName = null;
  }
  get ranged() { return RANGED.has(this.kind); }
  basicRange() { return this.ranged ? 12 : this.kind === 'qiang' ? 2.6 : 1.9; }
  update(dt) {
    this.tick(dt); if (!this.alive) return;
    // regeneration: a little life always, mana by inner strength
    this.life = Math.min(this.maxLife, this.life + (0.2 + this.t.regen + this.vit * 0.01) * dt * (this.g.inTown ? 6 : 1));
    this.mana = Math.min(this.maxMana, this.mana + (0.9 + this.ene * 0.06) * dt * (this.g.inTown ? 4 : 1));
    for (const k in this.cds) this.cds[k] -= dt;
    if (this.busy > 0 || this.stun > 0) return;
    const o = this.order; let moving = false;
    if (o) {
      if (o.type === 'move') { if (!this.path || o.dirty) { this.path = this.g.world.path(this.p.x, this.p.z, o.x, o.z) || []; o.dirty = false; } moving = !this.follow(this.speed, dt); if (!moving) this.order = null; }
      else if (o.type === 'attack') {
        const e = o.e; if (!e.alive) { this.order = null; }
        else {
          const d = dist(this, e) - e.radius, r = this.basicRange();
          if (d <= r && (!this.ranged || this.g.world.clear(this.p.x, this.p.z, e.p.x, e.p.z))) { this.lookAt(e.p.x, e.p.z); this.path = null; this.basic(e); if (o.once) this.order = null; }
          else { o.re = (o.re || 0) - dt; if (!this.path || o.re <= 0) { this.path = this.g.world.path(this.p.x, this.p.z, e.p.x, e.p.z) || []; o.re = 0.35; } this.follow(this.speed, dt); moving = true; }
        }
      } else { // walk up to something (an item, a person, a portal) and use it
        const T = o.at, d = Math.hypot(T.x - this.p.x, T.z - this.p.z);
        if (d <= (o.reach || 1.3)) { this.order = null; this.path = null; o.use(); }
        else { if (!this.path) this.path = this.g.world.path(this.p.x, this.p.z, T.x, T.z) || []; if (this.follow(this.speed, dt) && d > (o.reach || 1.3)) this.path = [{ x: T.x, z: T.z }]; moving = true; }
      }
    }
    if (this.busy <= 0) this.anim(moving ? 'Jog_Fwd_Loop' : this.stance, { speed: moving ? this.speed / 5.4 : 1 });
  }
  // the plain attack with whatever is in hand
  basic(e) {
    const W = WEAPONS[this.kind] || WEAPONS.none, clip = W.attacks[this.combo++ % W.attacks.length], d = this.act(clip, this.aspd * 1.15, 0.8);
    this.after(d * 0.42, () => {
      if (this.ranged) this.g.shoot({ from: this, x: this.p.x, z: this.p.z, tx: e.p.x, tz: e.p.z, speed: 20, range: 13, radius: 0.5, team: 'player', fx: this.kind === 'shan' ? 'wind' : 'dart', color: this.kind === 'shan' ? 0xd8f0ff : 0xd0d8e0, dmg: () => this.roll(1, 'dex') });
      else if (e.alive && dist(this, e) - e.radius <= this.basicRange() + 0.6) { const r = this.roll(); e.hurt(r.d, this, { crit: r.crit }); this.g.fx.spark(e.p.x, 1.1, e.p.z); }
    });
  }
  // a skill at a point: checks, the clip, then what the skill does a moment in
  cast(i, tx, tz) {
    const S = this.C.skills[i]; if (!S || !this.alive || this.busy > 0.05 || this.stun > 0) return false;
    if ((this.cds[S.id] || 0) > 0) return false;
    if (this.mana < S.mana) { this.g.say('內力不足'); return false; }
    this.mana -= S.mana; this.cds[S.id] = S.cd / this.aspd; this.order = null; this.path = null; this.lookAt(tx, tz);
    const lvl = this.skills[S.id] || 1, mult = S.dmg[0] + S.dmg[1] * (lvl - 1), d = this.act(S.clip, this.aspd * 1.2, S.type === 'dash' || S.type === 'blink' ? 0.3 : 0.7);
    castSkill(this.g, this, S, mult, lvl, tx, tz, d);
    return true;
  }
  hurt(n, src, opts = {}) {
    if (!this.alive || this.g.inTown) return;
    const k = opts.poison ? 1 : 1 - this.def / (this.def + 40 + this.level * 6); n = Math.max(1, Math.round(n * k));
    this.life -= n; this.g.num(this.p.x, 1.9, this.p.z, n, 'hurt');
    if (opts.slow) this.slowT = Math.max(this.slowT, opts.slow);
    if (this.life <= 0) { this.life = 0; this.alive = false; this.act('Death01', 1, 9); this.g.died(); }
    else if (n > this.maxLife * 0.12 && this.busy <= 0) this.act('Hit_Chest', 1.4, 0.5);
  }
  gainXp(x) {
    this.xp += x; let up = false;
    while (this.xp >= xpFor(this.level)) { this.xp -= xpFor(this.level); this.level++; this.points += 5; this.spoints += 1; up = true; }
    if (up) { this.recalc(); this.life = this.maxLife; this.mana = this.maxMana; this.g.say(`等級提升！第 ${this.level} 級`); this.g.fx.ring(this.p.x, this.p.z, 4, 0xffe080, 0.9); this.g.ui.refresh(); }
  }
}

// ---------------------------------------------------------------- skills
export function castSkill(g, pl, S, mult, lvl, tx, tz, d) {
  const delay = d * (S.type === 'dash' || S.type === 'blink' ? 0.15 : 0.38), stat = pl.C.basic.stat;
  const enemies = () => g.enemies.filter((e) => e.alive);
  pl.after(delay, () => {
    const x = pl.p.x, z = pl.p.z, face = pl.face, fx = Math.sin(face), fz = Math.cos(face);
    if (S.type === 'proj') {
      const n = S.count || 1;
      for (let k = 0; k < n; k++) { const a = face + (n > 1 ? (k / (n - 1) - 0.5) * S.spread * 2 : 0);
        g.shoot({ from: pl, x, z, tx: x + Math.sin(a) * 10, tz: z + Math.cos(a) * 10, speed: S.speed, range: S.range, radius: S.radius, pierce: S.pierce || 0, team: 'player', fx: S.fx, color: S.color,
          dmg: () => pl.roll(mult, stat), poison: S.poison ? { dps: (S.poison[0] + S.poison[1] * (lvl - 1)) * (1 + pl.level * 0.15), t: 4 } : null }); }
    } else if (S.type === 'aoe') {
      g.fx.ring(x, z, S.radius, S.color); g.fx.ring(x, z, S.radius * 0.7, S.color, 0.3, 1);
      for (const e of enemies()) if (dist(pl, e) < S.radius + e.radius) { const r = pl.roll(mult, stat); e.hurt(r.d, pl, { crit: r.crit }); }
    } else if (S.type === 'cone') {
      g.fx.arc(x, z, face, S.radius, (S.angle * Math.PI) / 180, S.color);
      for (const e of enemies()) { const dx = e.p.x - x, dz = e.p.z - z, dd = Math.hypot(dx, dz); if (dd > S.radius + e.radius) continue; const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / (dd || 1))));
        if (ang * 2 <= (S.angle * Math.PI) / 180 || dd < 1) { const r = pl.roll(mult, stat); e.hurt(r.d, pl, { crit: r.crit, knock: S.knock, from: pl }); } }
    } else if (S.type === 'line') {
      g.fx.thrust(x, z, face, S.length, S.color);
      for (const e of enemies()) { const dx = e.p.x - x, dz = e.p.z - z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (along > -0.3 && along < S.length + e.radius && side < S.width / 2 + e.radius) { const r = pl.roll(mult, stat); e.hurt(r.d, pl, { crit: r.crit }); } }
    } else if (S.type === 'dash') {   // rush along the ground (stopping at walls), hitting each thing passed once
      const hit = new Set(); let left = Math.min(S.dist, Math.hypot(tx - x, tz - z) + 0.5), t = 0;
      const step = () => { const s = Math.min(left, 0.6); left -= s; const moved = g.world.slide(pl.p, fx * s, fz * s, 0.3); g.fx.dust(pl.p.x, pl.p.z, 0xd8c098, 1, 0.35);
        for (const e of enemies()) if (!hit.has(e) && dist(pl, e) < S.radius + e.radius) { hit.add(e); const r = pl.roll(mult, stat); e.hurt(r.d, pl, { crit: r.crit, stun: S.stun }); }
        if (left > 0 && moved && t++ < 30) pl.after(0.016, step); };
      step();
    } else if (S.type === 'blink') {
      g.fx.smoke(x, z, S.radius); for (const e of enemies()) if (dist(pl, e) < S.radius + 1) e.slowT = Math.max(e.slowT, S.slow);
      let k = Math.min(S.dist, Math.hypot(tx - x, tz - z)); let nx = x + fx * k, nz = z + fz * k;
      while (k > 0 && !g.world.walk(nx, nz)) { k -= 0.5; nx = x + fx * k; nz = z + fz * k; }
      pl.p.x = nx; pl.p.z = nz; g.fx.smoke(nx, nz, 1.2);
    }
  });
}

// ---------------------------------------------------------------- enemies
const LOOKHUE = [0.02, 0.06, 0.1, 0.55, 0.62];
export async function makeEnemy(g, id, level, { champion = 0, boss = false, x, z }) {
  const D = ENEMIES[id], M = D.monster ? MONSTERS[D.monster] : null, ch = new Character(g.lib, M ? M.sex : Math.random() < 0.85 ? 'male' : 'female');
  if (M) await becomeMonster(ch, D.monster, weaponDef);
  else { // a person: random clothes from the enemy's list, dyed, a weapon
    const L = D.looks, pre = ch.sex === 'female' ? 'Female_' : 'Male_', pick = (a) => a[Math.floor(Math.random() * a.length)];
    for (const slot of ['head', 'body', 'arms', 'legs', 'feet']) { let f = L[slot] ? pick(L[slot]) : null; if (f && ch.sex === 'female') f = f.replace('Ranger_Feet_Boots', 'Ranger_Feet'); await ch.wear(slot, f ? [pre + f] : []); }
    for (const s of ['body', 'legs', 'head', 'arms']) ch.dyes[s].value.set(Math.random() < 0.25 ? 2 : 1, pick(L.hue || LOOKHUE), 0.55);
    await ch.setHair(pick(['Hair_Buzzed', 'Hair_SimpleParted', 'Hair_Beard', 'Hair_Long'])); ch.hairDye.value.set(2, 0, 1);
    ch.setSkin(pick(['#e8bc98', '#c48a62', '#d8a880'])); ch.setWeapon(weaponDef(D.weapon));
    Object.assign(ch.shape, { build: 0.9 + Math.random() * 0.4, height: 0.95 + Math.random() * 0.1 });
  }
  const e = new Enemy(g, ch, id, level, { champion, boss });
  e.p.set(x, 0, z); e.home = { x, z }; e.face = Math.random() * 6.28; e.root.rotation.y = e.face;
  return e;
}
export class Enemy extends Actor {
  constructor(g, ch, id, level, { champion, boss }) {
    super(g, ch); const D = (this.D = ENEMIES[id]); this.id = id; this.level = level; this.boss = boss || !!D.boss; this.champion = champion;
    const lf = Math.pow(1.22, level - 1), df = Math.pow(1.15, level - 1);
    this.maxLife = Math.round(D.life * lf); this.dmg = [D.dmg[0] * df, D.dmg[1] * df]; this.speedBase = D.speed; this.aspd = 1; this.armor = 0; this.slowOnHit = 0; this.fireDmg = 0; this.affixes = [];
    this.name = D.name; this.xp = Math.round(D.xp * Math.pow(1.18, level - 1));
    if (champion) { const keys = Object.keys(AFFIXES); for (let i = 0; i < (Math.random() < 0.4 ? 2 : 1); i++) { const k = keys[Math.floor(Math.random() * keys.length)]; if (!this.affixes.includes(k)) this.affixes.push(k); }
      this.maxLife *= 2.5; this.xp *= 3; this.name = '精英' + D.name;
      for (const k of this.affixes) { const A = AFFIXES[k]; if (A.life) this.maxLife *= A.life; if (A.speed) this.speedBase *= A.speed; if (A.aspd) this.aspd *= A.aspd; if (A.dmg) { this.dmg[0] *= A.dmg; this.dmg[1] *= A.dmg; } if (A.slow) this.slowOnHit = A.slow; if (A.fire) this.fireDmg = A.fire * df; if (A.armor) this.armor = A.armor; }
      ch.shape.height *= 1.12; this.aura = g.fx.aura(AFFIXES[this.affixes[0]].color || 0x6c8cff, 1.0); }
    if (this.boss) { this.aura = g.fx.aura(0xc8963a, 1.6); this.special = 4; this.radius = 0.9; }
    this.maxLife = Math.round(this.maxLife); this.life = this.maxLife; this.state = 'idle'; this.think = Math.random(); this.atkCd = 0;
    const M = D.monster ? MONSTERS[D.monster] : null; this.stance = M ? M.stance : (WEAPONS[D.weapon] || WEAPONS.none).stance; this.walkClip = M ? M.walk : 'Walk_Loop'; this.runClip = M ? M.walk : 'Jog_Fwd_Loop';
    this.anim(this.stance);
  }
  get speed() { return this.speedBase * (this.slowT > 0 ? 0.5 : 1); }
  update(dt) {
    this.tick(dt);
    if (this.aura) this.aura.position.set(this.p.x, 0.06, this.p.z);
    if (!this.alive) { this.deadT += dt; if (this.deadT > 6) this.p.y -= dt * 0.5; if (this.deadT > 9) this.g.removeEnemy(this); return; }
    this.atkCd -= dt; this.think -= dt;
    if (this.busy > 0 || this.stun > 0) { this.ch.walking = false; return; }
    const P = this.g.player, d = P.alive ? dist(this, P) : 1e9, ai = this.D.ai;
    // waking: the player near, or hurt; giving up: too far from home
    if (this.state === 'idle' && d < (this.boss ? 13 : 11) && !this.g.inTown) this.wake();
    if (this.state === 'hunt' && (Math.hypot(this.p.x - this.home.x, this.p.z - this.home.z) > 32 || !P.alive || this.g.inTown)) { this.state = 'home'; this.path = null; }
    let moving = false, sp = this.speed;
    if (this.state === 'idle') { // drift about near home
      if (this.think <= 0) { this.think = 2 + Math.random() * 4; const a = Math.random() * 6.28, r = Math.random() * 4; this.wander = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r }; }
      if (this.wander && this.g.world.walk(this.wander.x, this.wander.z)) { moving = !this.stepTo(this.wander.x, this.wander.z, sp * 0.35, dt); if (!moving) this.wander = null; }
      sp *= 0.35;
    } else if (this.state === 'home') { if (!this.path) this.path = this.g.world.path(this.p.x, this.p.z, this.home.x, this.home.z) || []; moving = !this.follow(sp, dt); if (!moving) { this.state = 'idle'; this.life = this.maxLife; } }
    else if (this.state === 'hunt') {
      const rng = this.D.range + P.radius + this.radius;
      if (this.boss && this.special <= 0 && d < 12) { this.bossMove(P, d); return; }
      this.special -= dt;
      if (ai === 'ranged' && d < 4.5) { this.lookAt(P.p.x, P.p.z); const ax = this.p.x - (P.p.x - this.p.x), az = this.p.z - (P.p.z - this.p.z); moving = !this.stepTo(ax, az, sp, dt); this.face += Math.PI; }
      else if (d <= rng && (ai !== 'ranged' || this.g.world.clear(this.p.x, this.p.z, P.p.x, P.p.z))) { if (this.atkCd <= 0) this.attack(P); else this.lookAt(P.p.x, P.p.z); }
      else { this.re = (this.re || 0) - dt; if (!this.path || this.re <= 0) { this.path = this.g.world.path(this.p.x, this.p.z, P.p.x, P.p.z, 2500) || [{ x: P.p.x, z: P.p.z }]; this.re = 0.5 + Math.random() * 0.3; }
        if (ai === 'hopper') sp *= Math.max(0.15, Math.sin(this.g.time * 5 + this.home.x)) * 1.6;   // it moves in hops
        moving = !this.follow(sp, dt); }
    }
    this.ch.walking = moving;
    if (this.busy <= 0) this.anim(moving ? (this.state === 'idle' ? this.walkClip : this.runClip) : this.stance, { speed: moving ? Math.max(0.6, sp / 3.2) : 1 });
  }
  wake() { if (this.state === 'hunt' || !this.alive) return; this.state = 'hunt'; this.path = null; for (const o of this.g.enemies) if (o !== this && o.alive && o.state === 'idle' && dist(this, o) < 8) o.wake(); }
  attack(P) {
    this.lookAt(P.p.x, P.p.z); const clip = this.D.attack[Math.floor(Math.random() * this.D.attack.length)], d = this.act(clip, this.aspd * 1.05, 0.9);
    this.atkCd = d + 0.5 + Math.random() * 0.6;
    this.after(d * 0.45, () => {
      if (this.D.proj) this.g.shoot({ from: this, x: this.p.x, z: this.p.z, tx: P.p.x, tz: P.p.z, speed: this.D.proj.speed, range: this.D.range + 3, radius: 0.5, team: 'enemy', fx: this.D.proj.fx, color: this.D.proj.color, dmg: () => ({ d: this.roll() }), slow: this.slowOnHit });
      else if (P.alive && dist(this, P) <= this.D.range + P.radius + this.radius + 0.5) { P.hurt(this.roll() + this.fireDmg, this, { slow: this.slowOnHit }); this.g.fx.spark(P.p.x, 1.1, P.p.z, 0xff6040); }
    });
  }
  roll() { return Math.round(this.dmg[0] + Math.random() * (this.dmg[1] - this.dmg[0])); }
  // the boss: a stomp (a red circle, then the ground shakes) or a charge
  bossMove(P, d) {
    this.special = 5 + Math.random() * 3; this.lookAt(P.p.x, P.p.z);
    if (d > 5 && Math.random() < 0.6) { // charge
      const dd = this.act('Sword_Dash', 0.8, 1); const fx = Math.sin(this.face), fz = Math.cos(this.face); let left = Math.min(14, d + 2), hit = false;
      this.g.fx.warn(this.p.x + fx * left / 2, this.p.z + fz * left / 2, 1.6, 0.4, 0xff8020);
      const step = () => { const s = Math.min(left, 0.55); left -= s; const ok = this.g.world.slide(this.p, fx * s, fz * s, 0.5); this.g.fx.dust(this.p.x, this.p.z, 0xc8a878, 1, 0.6);
        if (!hit && P.alive && dist(this, P) < 1.8) { hit = true; P.hurt(this.roll() * 1.3, this); P.stun = 0.6; this.g.shake(0.5); }
        if (left > 0 && ok) this.after(0.016, step); };
      this.after(0.35, step); this.busy = dd * 0.8;
    } else { // stomp
      const x = this.p.x, z = this.p.z; this.g.fx.warn(x, z, 5, 1.0); this.act('Sword_Heavy_Combo', 0.9, 1);
      this.after(1.0, () => { this.g.fx.ring(x, z, 5.5, 0xff8040, 0.6); this.g.fx.dust(x, z, 0xc8a878, 14, 0.8); this.g.shake(0.7); if (P.alive && Math.hypot(P.p.x - x, P.p.z - z) < 5 + P.radius) P.hurt(this.roll() * 1.5, this); });
    }
  }
  hurt(n, src, opts = {}) {
    if (!this.alive) return;
    n = Math.max(1, Math.round(n * (1 - this.armor)));
    this.life -= n; this.g.num(this.p.x, this.boss ? 3.2 : 2.1, this.p.z, n, opts.crit ? 'crit' : opts.poison ? 'heal' : '');
    if (src && src.t && src.t.leech && !opts.poison) src.life = Math.min(src.maxLife, src.life + n * src.t.leech / 100);
    if (opts.stun) this.stun = Math.max(this.stun, opts.stun * (this.boss ? 0.3 : 1));
    if (opts.knock && !this.boss && opts.from) { const dx = this.p.x - opts.from.p.x, dz = this.p.z - opts.from.p.z, l = Math.hypot(dx, dz) || 1; this.g.world.slide(this.p, (dx / l) * opts.knock, (dz / l) * opts.knock, 0.3); }
    if (opts.poison === undefined && src && src.t && src.t.fire) this.g.fx.spark(this.p.x, 1.2, this.p.z, 0xff7030);
    this.wake(); this.g.hover(this);
    if (this.life <= 0) return this.die(src);
    if (!opts.poison && this.busy <= 0 && Math.random() > (this.D.poise || 0.3) && !this.boss) { this.act('Hit_Chest', 1.5, 0.6); }
  }
  die(src) {
    this.life = 0; this.alive = false; this.deadT = 0; this.act('Death01', 1, 99); this.ch.walking = false;
    if (this.aura) { this.g.scene.remove(this.aura); this.aura = null; }
    const P = this.g.player; P.gainXp(Math.round(this.xp * Math.max(0.2, 1 - Math.max(0, P.level - this.level - 3) * 0.15)));
    for (const dr of rollDrops(this.level, { boss: this.boss, champion: this.champion, find: P.t.find })) this.g.drop(dr, this.p.x, this.p.z);
    if (this.boss) this.g.bossDown(this);
  }
}

// ---------------------------------------------------------------- townsfolk
export async function makeNPC(g, def) {
  if (def.role === 'stash') { // a great iron-bound chest, not a person
    const root = new THREE.Group(), wood = new THREE.MeshToonMaterial({ color: 0x6a3a1a }), iron = new THREE.MeshToonMaterial({ color: 0x3a3a40 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.9), wood); box.position.y = 0.4; box.castShadow = true; root.add(box);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.5, 12, 1, false, 0, Math.PI), wood); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 0.8; lid.castShadow = true; root.add(lid);
    for (const x of [-0.55, 0, 0.55]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.94), iron); band.position.set(x, 0.43, 0); root.add(band); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.06), new THREE.MeshToonMaterial({ color: 0xd4a83a })); lock.position.set(0, 0.62, 0.47); root.add(lock);
    root.position.set(def.at[0], 0, def.at[1]); root.rotation.y = 0.6;
    const W = g.world.W; for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) g.world.block[Math.floor(def.at[1] + dz) * W + Math.floor(def.at[0] + dx)] = 1;
    return { def, ch: null, root, p: root.position, name: def.name, role: 'stash', npc: true, radius: 0.8 };
  }
  const L = def.look, ch = new Character(g.lib, L.sex || 'male'), pre = L.sex === 'female' ? 'Female_' : 'Male_';
  for (const slot of ['body', 'arms', 'legs', 'feet']) await ch.wear(slot, L[slot] ? [pre + L[slot]] : slot === 'body' ? [] : [pre + (slot === 'arms' ? 'Peasant_Arms' : slot === 'legs' ? 'Peasant_Legs' : 'Peasant_Feet')]);
  for (const [k, v] of Object.entries(L.dye || {})) ch.dyes[k].value.set(...v);
  await ch.setHair(L.hair); ch.hairDye.value.set(2, 0, 1); ch.setSkin('#e8bc98');
  if (def.weapon) ch.setWeapon(weaponDef(def.weapon));
  const n = { def, ch, root: ch.root, p: ch.root.position, name: def.name, role: def.role, npc: true, radius: 0.5 };
  n.p.set(def.at[0], 0, def.at[1]); ch.play(def.role === 'talk' ? 'Idle_Talking_Loop' : 'Idle_Loop');
  return n;
}
