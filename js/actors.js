// The living things: the player, the enemies (with their AI), the player's summoned allies and the townsfolk, each a
// rig Character with a body and a mind. Also the skills (what each type of skill does when cast) and taking damage.
import * as THREE from 'three';
import { Character } from './rig/rig.js';
import { weaponDef, glowWeapon, WEAPONS } from './rig/weapons.js';
import { becomeMonster, MONSTERS } from './rig/monsters.js';
import { dressAny, applyLook } from './rig/looks.js';
import {
  CLASSES,
  xpFor,
  skillDef,
  passiveMods,
  XP_MUL,
  withVar,
  VAR_REQ,
  STAT_KEYS,
  LUK_BASE,
  isMain,
  BAT,
  swingMul,
  castTime,
  ASPD_MAX,
  pathLocked,
  pathOf,
  PATHS,
  PATH_LVL,
} from './data/classes.js';
import { ENEMIES, AFFIXES } from './data/enemies.js';
import { profKind, profBonus } from './data/jianghu.js';
import { totals, rollDrops, plusMul, scaleOf } from './items.js';
import { gemMods, gemDrop } from './gems.js';
import { rebirthMods, rbPower } from './rebirth.js';
import { autoAlloc, kindOf } from './gear.js';

export const RANGED = new Set(['anqi', 'shan']);
const dur = (g, clip) => (g.lib.clips[clip] || g.lib.clips.Idle_Loop).duration;
const dist = (a, b) => Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z);
const at = (v, lvl) => (Array.isArray(v) ? v[0] + v[1] * (lvl - 1) : v); // a skill number at a level

export class Actor {
  constructor(g, ch) {
    this.g = g;
    this.ch = ch;
    this.root = ch.root;
    this.p = ch.root.position;
    this.alive = true;
    this.face = 0;
    this.radius = 0.45;
    this.busy = 0;
    this.events = [];
    this.stun = 0;
    this.slowT = 0;
    this.poison = null;
    this.burn = null;
    this.animName = null;
  }
  anim(name, { once = false, speed = 1, force = false } = {}) {
    if (!force && !once && this.animName === name) return;
    this.animName = once ? null : name;
    this.ch.play(name, { once, speed, fade: 0.15 });
  }
  lookAt(x, z) {
    this.face = Math.atan2(x - this.p.x, z - this.p.z);
  }
  after(t, fn) {
    this.events.push({ t, fn });
  }
  // play a clip once as an action: busy (no moving) for most of it
  act(clip, speed = 1, hold = 0.85) {
    const d = dur(this.g, clip) / speed;
    this.anim(clip, { once: true, speed });
    this.busy = d * hold;
    return d;
  }
  tick(dt) {
    for (const e of this.events) e.t -= dt;
    const due = this.events.filter((e) => e.t <= 0);
    this.events = this.events.filter((e) => e.t > 0);
    for (const e of due) if (this.alive) e.fn();
    this.busy -= dt;
    this.stun -= dt;
    this.slowT -= dt;
    // poison and burning: damage over time
    for (const k of ['poison', 'burn']) {
      const D = this[k];
      if (!D || !this.alive) continue;
      D.t -= dt;
      D.acc += D.dps * dt;
      if (D.acc >= 1) {
        const n = Math.floor(D.acc);
        D.acc -= n;
        this.hurt(n, D.src, { dot: k });
      }
      if (D.t <= 0) this[k] = null;
    }
    let d = this.face - this.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * Math.min(1, dt * 14);
  }
  // a step towards (x, z); true once there
  stepTo(x, z, speed, dt) {
    const dx = x - this.p.x,
      dz = z - this.p.z,
      d = Math.hypot(dx, dz);
    if (d < 0.1) return true;
    const s = Math.min(d, speed * dt),
      W = this.g.world,
      moved = W.slide(this.p, (dx / d) * s, (dz / d) * s, 0.3);
    this.face = Math.atan2(dx, dz);
    // kẹt (không nhích được) quá 0,4 giây: lùi nửa bước sang bên rồi tìm đường lại
    if (moved) this.stuckT = 0;
    else if ((this.stuckT = (this.stuckT || 0) + dt) > 0.4) {
      this.stuckT = 0;
      this.stuckN = (this.stuckN || 0) + 1; // (đếm số lần kẹt: tools/balance.mjs đo)
      const side = Math.random() < 0.5 ? 1 : -1;
      W.slide(
        this.p,
        (-dz / d) * 0.5 * side - (dx / d) * 0.25,
        (dx / d) * 0.5 * side - (dz / d) * 0.25,
        0.3,
      );
      this.path = null;
      if (this.order) this.order.dirty = true;
      return false;
    }
    return d <= s + 0.05;
  }
  // follow a path (list of points) at speed; true when its end is reached
  follow(speed, dt) {
    if (!this.path || !this.path.length) return true;
    const q = this.path[0];
    if (this.stepTo(q.x, q.z, speed, dt) && this.path) this.path.shift();
    if (!this.path) return false; // (vừa lách khỏi chỗ kẹt: chưa tới, lần sau tìm đường lại)
    return !this.path.length;
  }
  dot(kind, dps, t, src) {
    if (!this.alive || dps <= 0) return;
    const D = this[kind];
    if (D && D.dps > dps && D.t > 0.5) return;
    this[kind] = { dps, t, acc: D ? D.acc : 0, src };
  }
}

// ---------------------------------------------------------------- the player
export class Player extends Actor {
  constructor(g, ch, save) {
    super(g, ch);
    Object.assign(this, save);
    this.C = CLASSES[this.cls];
    this.combo = 0;
    this.cds = {};
    this.order = null;
    this.buffs = {};
    this.shield = 0;
    this.recalc();
    this.life = Math.min(save.life ?? this.maxLife, this.maxLife);
    this.mana = Math.min(save.mana ?? this.maxMana, this.maxMana);
    this.radius = 0.4;
  }
  // everything added up: the school's stats and points, the items, the passive skills, the buffs running
  recalc() {
    const C = this.C,
      items = totals(this.equip, this.plus || {}, this.level),
      all = Math.floor(items.allSkills || 0),
      eff = {};
    for (const [k, v] of Object.entries(this.skills || {}))
      if (v && !this.locked(k)) eff[k] = v + all;
    // ký ức tiền kiếp: 1 nội công của lộ tuyến kiếp trước, giữ ở nửa tầng
    const M = this.mem;
    if (M && M.id && skillDef(this.cls, M.id)) eff[M.id] = Math.max(eff[M.id] || 0, M.lv);
    const pm = passiveMods(this.cls, eff),
      bm = {};
    for (const b of Object.values(this.buffs || {}))
      for (const [k, v] of Object.entries(b.mods)) bm[k] = (bm[k] || 0) + v;
    const t = (this.t = {});
    const gm = gemMods(this.equip, this.level); // (ngọc khảm trên đồ đang mặc, áp chế theo cấp)
    for (const src of [items, pm, bm, rebirthMods(rbPower(this)), gm])
      for (const [k, v] of Object.entries(src)) t[k] = (t[k] || 0) + v;
    this.prof = this.prof || {};
    const w0 = this.equip.weapon;
    t.profPct = profBonus(this.prof[profKind(w0 ? w0.kind : 'none')]);
    t.dmgPct = (t.dmgPct || 0) + t.profPct;
    for (const k of STAT_KEYS)
      this[k] =
        (C.stats[k] ?? LUK_BASE) + (this.alloc[k] || 0) + (items[k] || 0) + (t.allStat || 0); // (+ Toàn Năng)
    // May mắn: Tầm Bảo +0,5%/điểm (cộng vào dòng Tầm Bảo của đồ)
    t.find = (t.find || 0) + Math.round(this.luk * 0.5);
    this.maxLife = Math.round(
      (C.life + this.vit * 4 + (this.level - 1) * 4 + (items.life || 0)) *
        (1 + (t.lifePct || 0) / 100),
    );
    this.maxMana = Math.round(C.mana + this.ene * 3 + (this.level - 1) * 1.5 + (t.mana || 0));
    // Nội lực: giảm tiêu hao chiêu 0,15%/điểm (tối đa 25%)
    this.costCut = Math.min(40, Math.min(25, this.ene * 0.15) + (t.costCut || 0)); // (+ đồ Tĩnh Tâm)
    this.def = Math.round(
      (items.def + Math.floor(this.dex / 4) + (pm.def || 0) + (bm.def || 0)) *
        (1 + ((pm.defPct || 0) + (bm.defPct || 0) + (gm.gDefPct || 0)) / 100),
    );
    this.speed = 5.4 * (1 + (t.move || 0) / 100);
    // Thân pháp: tốc đánh +0,2%/điểm (tối đa 40%). May mắn: chí mạng +0,15%/điểm, né +0,12%/điểm (tối đa 30%)
    this.dexAspd = Math.min(40, this.dex * 0.2);
    this.aspd = Math.min(ASPD_MAX, 1 + ((t.aspd || 0) + this.dexAspd) / 100) + (t.aspdX || 0) / 100;
    this.crit = 5 + this.luk * 0.15 + (t.crit || 0);
    this.dodge = Math.min(45, Math.min(30, this.luk * 0.12) + (t.dodge || 0));
    this.block = Math.min(40, t.block || 0);
    this.dr = Math.min(80, t.dr || 0);
    const w = this.equip.weapon,
      wf = scaleOf(w, this.level);
    this.kind = w ? w.kind : 'none';
    // binh khí bị áp chế theo cấp (4b), nhưng không yếu hơn tay không
    const fist = C.fists
      ? [Math.round(2 + this.level * 0.8), Math.round(5 + this.level * 1.4)]
      : [1, 3];
    this.wdmg = w
      ? [
          Math.max(fist[0], Math.round(w.dmg[0] * plusMul(this.plus?.weapon) * wf)),
          Math.max(fist[1], Math.round(w.dmg[1] * plusMul(this.plus?.weapon) * wf)),
        ]
      : C.fists
        ? [Math.round(2 + this.level * 0.8), Math.round(5 + this.level * 1.4)]
        : [1, 3];
    this.life = Math.min(this.life ?? this.maxLife, this.maxLife);
    this.mana = Math.min(this.mana ?? this.maxMana, this.maxMana);
  }
  // hệ số sát thương: Sức mạnh +1,5%/điểm, Thân pháp +0,6%/điểm, cộng % từ đồ và võ học
  dmgMul() {
    const t = this.t,
      // cộng dồn (Long Nộ): mỗi đòn trúng liên tiếp +%; linh thú đang sống (Yêu Vương Uy) +% mỗi con, tối đa 8 con
      stack = t.stackDmg ? (this.stackN || 0) * t.stackDmg : 0,
      pack = t.allyDmg ? Math.min(8, this.g.allies.filter((a) => a.alive).length) * t.allyDmg : 0;
    return 1 + this.str * 0.015 + this.dex * 0.006 + ((t.dmgPct || 0) + stack + pack) / 100;
  }
  // nội lực một chiêu cần (sau khi Nội lực giảm tiêu hao)
  manaCost(S) {
    return Math.max(0, Math.round(S.mana * (1 - (this.costCut || 0) / 100)));
  }
  // a damage roll: weapon damage, the stats, the items and skills, sometimes a critical
  roll(mult = 1) {
    const t = this.t,
      [a, b] = this.wdmg;
    let d =
      (a + Math.random() * (b - a)) * this.dmgMul() * mult +
      ((t.fire || 0) + (t.frostDmg || 0)) * mult * 0.6;
    let crit = Math.random() * 100 < this.crit;
    if (this.sureCrit) {
      crit = true; // (Kiếm Tâm: đòn kế tiếp chắc chắn chí mạng)
      this.sureCrit = false;
    }
    if (crit) d *= 1.8 + (t.critDmg || 0) / 100;
    return { d: Math.max(1, Math.round(d)), crit };
  }
  // the paper doll: the school's clothes, replaced by whatever is worn, dyed as the items are; the weapon in hand
  async dress() {
    const L = this.C.look,
      ch = this.ch,
      pre = this.sex === 'female' ? 'Female_' : 'Male_';
    const fix = (f) =>
      f && this.sex === 'female'
        ? f.replace('Ranger_Feet_Boots', 'Ranger_Feet').replace('Acc_Pauldron', 'Acc_Pauldrons')
        : f;
    for (const slot of ['head', 'body', 'acc', 'arms', 'legs', 'feet']) {
      const it = this.equip[slot],
        file = it ? it.look : L[slot];
      await ch.wear(slot, file ? [pre + fix(file)] : []);
      ch.dyes[slot].value.set(...((it && it.dye) || (L.dye && L.dye[slot]) || [0, 0, 1]));
    }
    await ch.setHair(this.equip.head || L.head ? null : this.hair);
    ch.hairDye.value.set(...(this.hairDye || [2, 0, 1]));
    ch.setSkin(this.skin || null);
    await applyLook(ch, this.look, { hooded: !!(this.equip.head || L.head) }); // (the 紙娃娃: build, face, beard, things worn)
    ch.setWeapon(weaponDef(this.kind === 'none' ? 'none' : this.kind));
    const w = this.equip.weapon;
    if (w) glowWeapon(ch.weaponObjs, w.rarity, this.plus?.weapon || 0);
    this.stance = (WEAPONS[this.kind] || WEAPONS.none).stance;
    this.animName = null;
  }
  get ranged() {
    return RANGED.has(this.kind);
  }
  basicRange() {
    return this.ranged ? 12 : this.kind === 'qiang' ? 2.6 : 1.9;
  }
  lvl(id) {
    const b = (this.skills && this.skills[id]) || 0;
    return b && !this.locked(id) ? b + Math.floor((this.t && this.t.allSkills) || 0) : 0;
  } // (items can add to every learned skill)
  // võ học đã học nhưng tạm khóa: cấp nhân vật (sau chuyển sinh) chưa tới cấp yêu cầu của chiêu
  // hoặc chiêu thuộc lộ tuyến không chọn (đợt 2)
  locked(id) {
    const S = id && skillDef(this.cls, id);
    return !!(S && (this.level < (S.req || 1) || pathLocked(this.cls, this.route, id)));
  }
  // chiêu đã áp kiểu biến (từ tầng VAR_REQ, xem classes.js withVar)
  skill(id) {
    const S = id && skillDef(this.cls, id);
    if (!S) return null;
    const v = this.vars && this.vars[id];
    return v != null && (this.skills[id] || 0) >= VAR_REQ ? withVar(S, v) : S;
  }
  update(dt) {
    this.tick(dt);
    if (!this.alive) return;
    const t = this.t;
    this.life = Math.min(
      this.maxLife,
      this.life + (0.2 + (t.regen || 0) + this.vit * 0.01) * dt * (this.g.inTown ? 6 : 1),
    );
    this.mana = Math.min(
      this.maxMana,
      this.mana + (0.9 + this.ene * 0.06 + (t.manaRegen || 0)) * dt * (this.g.inTown ? 4 : 1),
    );
    for (const k in this.cds) this.cds[k] -= dt;
    if (this.stackN && (this.stackT = (this.stackT || 0) - dt) <= 0) this.stackN = 0; // (ngừng đánh 3 giây: mất cộng dồn)
    let ended = false;
    for (const [id, b] of Object.entries(this.buffs)) {
      b.t -= dt;
      if (b.t <= 0) {
        delete this.buffs[id];
        ended = true;
      }
    }
    if (ended) {
      this.recalc();
      if (!Object.values(this.buffs).some((b) => b.mods.shield)) this.shield = 0;
    }
    if (this.busy > 0 || this.stun > 0) return;
    const o = this.order;
    let moving = false;
    if (o) {
      if (o.type === 'move') {
        if (!this.path || o.dirty) {
          this.path = this.g.world.path(this.p.x, this.p.z, o.x, o.z) || [];
          o.dirty = false;
        }
        moving = !this.follow(this.speed, dt);
        if (!moving) this.order = null;
      } else if (o.type === 'attack') {
        const e = o.e;
        if (!e.alive) {
          this.order = null;
        } else {
          const d = dist(this, e) - e.radius,
            M = this.mainSkill(),
            r = M && this.mana >= this.mainCost(M) ? this.mainRange(M) : this.basicRange();
          if (d <= r && (!this.ranged || this.g.world.clear(this.p.x, this.p.z, e.p.x, e.p.z))) {
            this.lookAt(e.p.x, e.p.z);
            this.path = null;
            // treo máy: còn chiêu dùng được thì dùng chiêu thay cho đòn tay
            const A = this.g.auto;
            if (!(A && A.on && A.tryCast(e))) this.swing(e);
            if (o.once) this.order = null;
          } else {
            o.re = (o.re || 0) - dt;
            if (!this.path || o.re <= 0) {
              this.path = this.g.world.path(this.p.x, this.p.z, e.p.x, e.p.z) || [];
              o.re = 0.35;
            }
            this.follow(this.speed, dt);
            moving = true;
          }
        }
      } else {
        // walk up to something (an item, a person, a portal) and use it
        const T = o.at,
          d = Math.hypot(T.x - this.p.x, T.z - this.p.z);
        if (d <= (o.reach || 1.3)) {
          this.order = null;
          this.path = null;
          o.use();
        } else {
          if (!this.path) this.path = this.g.world.path(this.p.x, this.p.z, T.x, T.z) || [];
          if (this.follow(this.speed, dt) && d > (o.reach || 1.3)) this.path = [{ x: T.x, z: T.z }];
          moving = true;
        }
      }
    }
    if (this.busy <= 0)
      this.anim(moving ? 'Jog_Fwd_Loop' : this.stance, { speed: moving ? this.speed / 5.4 : 1 });
  }
  // the plain attack with whatever is in hand (or the fists, for the monks)
  // a blow with the weapon in hand: its proficiency rises (every so often the bonus is counted again)
  practise(n = 1) {
    const k = profKind(this.kind);
    this.prof[k] = (this.prof[k] || 0) + n;
    if (this.prof[k] % 20 < n) this.recalc();
  }
  // ---- chiêu chủ lực (đợt 1 làm lại võ học): 1 chiêu tự đánh lặp lại thay đòn tay, nhịp theo binh khí ÷ tốc đánh
  mainSkill() {
    const ok = (id) => {
      const S = id && this.skill(id);
      return S && isMain(S) && this.lvl(id) ? S : null;
    };
    let S = ok(this.main);
    if (S) return S;
    // chưa chọn (hoặc chiêu đã chọn bị khoá): lấy chiêu chủ lực mạnh nhất đã học
    let bv = 0;
    for (const id of Object.keys(this.skills || {})) {
      const T = ok(id);
      if (!T) continue;
      const v = T.dmg[0] + T.dmg[1] * (this.lvl(id) - 1);
      if (v > bv) ((bv = v), (S = T));
    }
    return S || null;
  }
  // hồi chiêu thật của chiêu kích hoạt. Chiêu loại chủ lực nhưng không được chọn làm chủ lực thì hồi lâu hơn
  // (tối thiểu 2,5s), để không spam được như trước
  cdOf(S) {
    const base = isMain(S) ? Math.max(2.5, S.cd * 2) : S.cd;
    return (
      base * (1 - Math.min(40, this.t.cdr || 0) / 100) * (1 - Math.min(50, this.t.cdrX || 0) / 100)
    );
  }
  // nội lực mỗi đòn chủ lực: 1–4
  mainCost(S) {
    return Math.max(1, Math.min(4, Math.round(this.manaCost(S) * 0.4)));
  }
  mainRange(S) {
    return S.type === 'proj'
      ? Math.min(12, (S.range || 10) * 0.85)
      : S.type === 'line'
        ? S.length * 0.9
        : Math.max(1.9, (S.radius || 2) * 0.8);
  }
  // nhịp một đòn chủ lực (giây)
  swingTime(S) {
    return ((BAT[this.kind] || BAT.none) * swingMul(S)) / this.aspd;
  }
  // đánh một đòn: chiêu chủ lực nếu có và đủ nội lực, không thì đòn tay
  swing(e) {
    const S = this.mainSkill();
    if (S && this.mana >= this.mainCost(S) && this.mainStrike(S, e.p.x, e.p.z)) return;
    this.basic(e);
  }
  mainStrike(S, tx, tz) {
    if (!this.alive || this.busy > 0.05 || this.stun > 0) return false;
    const cost = this.mainCost(S);
    if (this.mana < cost) return false;
    if (!(this.t.freeCast && Math.random() * 100 < this.t.freeCast)) this.mana -= cost;
    const lvl = this.lvl(S.id),
      T = this.swingTime(S);
    this.lookAt(tx, tz);
    this.path = null;
    // hoạt ảnh: clip dài (Heavy_Combo 4,3s, Regular_C 2s) đổi sang đòn ngắn của binh khí, co cho vừa nhịp
    const W = WEAPONS[this.kind] || WEAPONS.none,
      long = dur(this.g, S.clip) > 1.1,
      clip = long ? W.attacks[this.combo++ % W.attacks.length] : S.clip,
      sp = Math.max(0.8, Math.min(4, dur(this.g, clip) / T));
    this.anim(clip, { once: true, speed: sp });
    this.busy = T;
    let mult = S.dmg[0] + S.dmg[1] * (lvl - 1);
    if (this.t.nextCrit && Math.random() * 100 < this.t.nextCrit) this.sureCrit = true;
    // đòn trúng ở 35% nhịp (castSkill: trễ = d × 0,38)
    castSkill(this.g, this, S, mult, lvl, tx, tz, (T * 0.35) / 0.38);
    this.practise();
    this.mainHits = (this.mainHits || 0) + 1;
    return true;
  }
  basic(e) {
    this.practise();
    const W = WEAPONS[this.kind] || WEAPONS.none,
      clip = W.attacks[this.combo++ % W.attacks.length],
      d = this.act(clip, this.aspd * 1.15, 0.8);
    this.after(d * 0.42, () => {
      if (this.ranged)
        this.g.shoot({
          from: this,
          x: this.p.x,
          z: this.p.z,
          tx: e.p.x,
          tz: e.p.z,
          speed: 20,
          range: 13,
          radius: 0.5,
          team: 'player',
          fx: this.kind === 'shan' ? 'wind' : 'dart',
          color: this.kind === 'shan' ? 0xd8f0ff : 0xd0d8e0,
          dmg: () => this.roll(1),
          onHit: (t, r) => this.strike(t, r),
        });
      else if (e.alive && dist(this, e) - e.radius <= this.basicRange() + 0.6) {
        this.strike(e, this.roll());
        this.g.fx.spark(e.p.x, 1.1, e.p.z);
      }
    });
  }
  // a blow landing: damage, and what the skill or the hero's passives carry with it
  strike(e, r, S = null, lvl = 1) {
    const o = { crit: r.crit, from: this },
      t = this.t;
    if (S) {
      if (S.knock) o.knock = S.knock;
      if (S.stun) o.stun = S.stun;
      if (S.elem === 'frost') o.slow = 2.5;
      if (S.elem === 'freeze') o.stun = 1.4;
      if (S.elem === 'stun') o.stun = Math.max(o.stun || 0, 1.1);
    }
    if (t.frostDmg && Math.random() < 0.3) o.slow = Math.max(o.slow || 0, 1.5);
    // Kim Cương Nộ Mục: đánh kẻ đang choáng mạnh hơn
    if (t.stunDmg && e.stun > 0) r = { ...r, d: Math.round(r.d * (1 + t.stunDmg / 100)) };
    if (t.stackDmg) {
      this.stackN = Math.min(10, (this.stackN || 0) + 1);
      this.stackT = 3;
    }
    // Ám Ảnh Sát: chí mạng hồi nội lực
    if (r.crit && t.critMana) this.mana = Math.min(this.maxMana, this.mana + t.critMana);
    // đặc hiệu đồ: Đoạn Mệnh (địch yếu máu), Trảm Tướng (thủ lĩnh/tinh anh)
    let up = 0;
    if (t.execPct && e.life < e.maxLife * 0.3) up += t.execPct;
    if (t.bossPct && (e.boss || e.champion)) up += t.bossPct;
    if (up) r = { ...r, d: Math.round(r.d * (1 + up / 100)) };
    e.hurt(r.d, this, o);
    // Lôi Động: sét lan sang 3 địch gần; Truy Ảnh: đánh thêm một đòn
    if (t.chainPct && Math.random() * 100 < t.chainPct) {
      const near = this.g.enemies
        .filter((x) => x.alive && x !== e && Math.hypot(x.p.x - e.p.x, x.p.z - e.p.z) < 5)
        .slice(0, 3);
      for (const x of near) {
        this.g.fx.spark(x.p.x, 1.2, x.p.z, 0x90c0ff);
        x.hurt(Math.max(1, Math.round(r.d * 0.5)), this, {});
      }
      if (near.length) this.g.fx.ring(e.p.x, e.p.z, 1.4, 0x90c0ff, 0.3);
    }
    if (t.echoPct && e.alive && Math.random() * 100 < t.echoPct) {
      this.g.fx.spark(e.p.x, 1.4, e.p.z, 0xe0e0ff);
      e.hurt(Math.max(1, Math.round(r.d * 0.6)), this, { crit: r.crit });
    }
    if (!e.alive) return;
    if (S && (S.elem === 'fire' || S.burn))
      e.dot('burn', r.d * 0.2 * (1 + (t.burnPct || 0) / 100), 3, this);
    else if (t.fire && Math.random() < 0.25)
      e.dot('burn', t.fire * 0.6 * (1 + (t.burnPct || 0) / 100), 2.5, this);
    if (S && S.poison)
      e.dot(
        'poison',
        at(S.poison, lvl) * (1 + this.level * 0.15) * (1 + (t.poisonPct || 0) / 100),
        4,
        this,
      );
  }
  // a skill from the bar (slot 0-5) at a point
  cast(i, tx, tz) {
    return this.castId(this.bar && this.bar[i], tx, tz);
  }
  // a learned skill by id at a point: checks, the clip, then what the skill does a moment in
  castId(id, tx, tz) {
    const S = id && this.skill(id),
      lvl = id ? this.lvl(id) : 0;
    if (!S || !lvl || S.type === 'passive' || !this.alive || this.busy > 0.05 || this.stun > 0)
      return false;
    const M = this.mainSkill();
    if (M && M.id === S.id) {
      if (this.mainStrike(S, tx, tz)) {
        this.order = null;
        return true;
      }
      this.g.say('Không đủ nội lực');
      return false;
    }
    if ((this.cds[S.id] || 0) > 0) return false;
    const cost = this.manaCost(S);
    if (this.mana < cost) {
      this.g.say('Không đủ nội lực');
      return false;
    }
    // Vô Tướng: có lúc dùng chiêu không tốn nội lực
    if (!(this.t.freeCast && Math.random() * 100 < this.t.freeCast)) this.mana -= cost;
    // chiêu kích hoạt: hồi chiêu cố định, tốc đánh không chia; chỉ giảm bằng "giảm hồi chiêu" (tối đa 40%)
    this.cds[S.id] = this.cdOf(S);
    this.order = null;
    this.path = null;
    this.lookAt(tx, tz);
    let mult = S.dmg ? S.dmg[0] + S.dmg[1] * (lvl - 1) : 0;
    // liên chiêu: chiêu gây sát thương nối sau một chiêu khác trong 2 giây thì mạnh hơn
    const now = performance.now() / 1000,
      L = this.lastCast;
    if (mult && this.t.comboPct && L && L.id !== S.id && now - L.at < 2) {
      mult *= 1 + this.t.comboPct / 100;
      this.g.num(this.p.x, 2.4, this.p.z, 'Liên chiêu', 'gold');
    }
    if (mult) this.lastCast = { id: S.id, at: now };
    if (mult && this.t.nextCrit && Math.random() * 100 < this.t.nextCrit) this.sureCrit = true;
    // tung chiêu nhanh 0,12–0,3s rồi làm việc khác ngay; hoạt ảnh tự bị ngắt khi nhân vật chạy/đánh tiếp
    const ct = castTime(S);
    this.anim(S.clip, {
      once: true,
      speed: Math.max(1.2, Math.min(4, (dur(this.g, S.clip) * 0.38) / Math.max(0.2, ct))),
    });
    this.busy = ct;
    castSkill(this.g, this, S, mult, lvl, tx, tz, ct / 0.4);
    if (S.dmg && S.dmg[0]) this.practise(2);
    return true;
  }
  addBuff(S, lvl) {
    const mods = {};
    for (const [k, v] of Object.entries(S.mods)) mods[k] = at(v, lvl);
    this.buffs[S.id] = { t: S.dur, mods, name: S.name, icon: S.icon };
    if (mods.shield) this.shield = Math.max(this.shield, mods.shield * (1 + this.level * 0.05));
    this.recalc();
  }
  hurt(n, src, opts = {}) {
    if (!this.alive || this.g.inTown) return;
    if (!opts.dot) {
      if (Math.random() * 100 < this.dodge) {
        this.g.num(this.p.x, 1.9, this.p.z, 'Né', 'xp');
        if (this.t.dodgeMana) this.mana = Math.min(this.maxMana, this.mana + this.t.dodgeMana); // Phiêu Hồn
        return;
      }
      if (Math.random() * 100 < this.block) {
        this.g.num(this.p.x, 1.9, this.p.z, 'Đỡ', 'gold');
        // Đáng Cách: đỡ được đòn thì hồi máu
        if (this.t.blockHeal)
          this.life = Math.min(this.maxLife, this.life + (this.maxLife * this.t.blockHeal) / 100);
        if (src && src.hurt && this.t.thorns) src.hurt(this.t.thorns * 2, this, {});
        return;
      }
    }
    const k = opts.dot ? 1 : 1 - this.def / (this.def + 40 + this.level * 6);
    // Cuồng Huyết: máu dưới 35% thì giảm sát thương nhận (tối đa 40%)
    const low = this.t.lowDr && this.life < this.maxLife * 0.35 ? Math.min(40, this.t.lowDr) : 0;
    n = Math.max(1, Math.round(n * k * (1 - this.dr / 100) * (1 - low / 100)));
    if (this.shield > 0) {
      const a = Math.min(this.shield, n);
      this.shield -= a;
      n -= a;
      if (!n) {
        this.g.num(this.p.x, 1.9, this.p.z, 'Hộ', 'gold');
        return;
      }
    }
    this.life -= n;
    this.g.num(this.p.x, 1.9, this.p.z, n, 'hurt');
    const g = this.g,
      t = this.t;
    // Kim Chung: máu dưới 40% tạo khiên (20 giây một lần)
    if (
      t.guardPct &&
      this.life > 0 &&
      this.life < this.maxLife * 0.4 &&
      g.time >= (this.guardT || 0)
    ) {
      this.guardT = g.time + 20;
      this.shield = Math.max(this.shield, (this.maxLife * Math.min(60, t.guardPct)) / 100);
      this.buffs.guard = { t: 8, mods: { shield: 1 }, name: 'Kim Chung', icon: 'Chung' };
      g.fx.ring(this.p.x, this.p.z, 1.8, 0xffd060, 0.6);
      g.num(this.p.x, 2.3, this.p.z, 'Kim Chung', 'gold');
    }
    // Hàn Băng: bị đánh có lúc đóng băng địch quanh mình
    if (t.novaPct && !opts.dot && Math.random() * 100 < t.novaPct) {
      for (const e of g.enemies)
        if (e.alive && Math.hypot(e.p.x - this.p.x, e.p.z - this.p.z) < 3.5)
          e.stun = Math.max(e.stun, e.boss ? 0.36 : 1.2);
      g.fx.ring(this.p.x, this.p.z, 3.5, 0x80d0ff, 0.5);
    }
    if (opts.slow) this.slowT = Math.max(this.slowT, opts.slow);
    if (opts.melee && src && src.alive && src.hurt) {
      if (this.t.thorns) src.hurt(this.t.thorns, this, {});
      if (this.t.thornsFrost) src.slowT = Math.max(src.slowT, 2);
    }
    if (this.life <= 0) {
      this.life = 0;
      this.alive = false;
      this.act('Death01', 1, 9);
      this.g.died();
    } else if (n > this.maxLife * 0.12 && this.busy <= 0) this.act('Hit_Chest', 1.4, 0.5);
  }
  gainXp(x) {
    this.g.offline?.earn('xp', x);
    this.xp += x;
    let up = false;
    while (this.xp >= xpFor(this.level)) {
      this.xp -= xpFor(this.level);
      this.level++;
      this.points += 5;
      // (sau chuyển sinh: chỉ cấp vượt đỉnh cũ mới cho điểm võ học, khỏi cày lại vô hạn)
      if (this.level > (this.peak || 0)) this.spoints += this.level % 5 === 0 ? 2 : 1;
      up = true;
    }
    if (up) {
      if (this.g.auto?.set.autoStat && this.points > 0) {
        autoAlloc(this, this.points);
        this.points = 0;
      }
      this.recalc();
      this.life = this.maxLife;
      this.mana = this.maxMana;
      this.g.say(`Lên cấp! Cấp ${this.level}`);
      // đủ cấp chọn lộ tuyến: treo máy tự chọn lộ đã cộng nhiều điểm hơn, chơi tay thì nhắc
      if (this.route == null && this.level >= PATH_LVL && PATHS[this.cls]) {
        if (this.g.auto?.on) {
          const pts = [0, 1].map((k) =>
            Object.entries(this.skills || {}).reduce(
              (s, [id, v]) => s + (pathOf(this.cls, id) === k ? v : 0),
              0,
            ),
          );
          this.g.choosePath?.(pts[1] > pts[0] ? 1 : 0);
        } else if (this.level === PATH_LVL) this.g.say('Đủ cấp chọn lộ tuyến: mở Võ học (K)');
      }
      // võ học tạm khóa (sau chuyển sinh) vừa mở lại
      const open = Object.keys(this.skills || {}).filter((id) => {
        const S = skillDef(this.cls, id);
        return S && S.req > this.level - 1 && S.req <= this.level;
      });
      if (open.length) {
        this.g.say(`Mở lại võ học: ${open.map((id) => skillDef(this.cls, id).name).join(', ')}`);
        this.g.ui.buildSkills?.();
      }
      if (this.g.auto?.set.autoEquip !== false) this.g.equipBest?.(true); // (đồ trong túi vừa đủ cấp mặc)
      this.g.fx.ring(this.p.x, this.p.z, 4, 0xffe080, 0.9);
      this.g.ui.refresh();
    }
  }
}

// bị động kích hoạt khi hạ địch (đợt 2): hồi máu, tăng tốc đánh, độc lây, xác cháy nổ
function killEffects(g, P, dead) {
  const t = P.t,
    near = (r) =>
      g.enemies.filter((e) => e.alive && Math.hypot(e.p.x - dead.p.x, e.p.z - dead.p.z) < r);
  if (t.killHeal) P.life = Math.min(P.maxLife, P.life + (P.maxLife * t.killHeal) / 100);
  if (t.killRush) {
    const had = !!P.buffs.killRush;
    P.buffs.killRush = {
      t: 4,
      mods: { aspd: Math.min(40, t.killRush) },
      name: 'Thực Hồn',
      icon: 'Hồn',
    };
    if (!had) P.recalc();
  }
  if (t.poisonSpread && dead.poison && dead.poison.t > 0) {
    for (const e of near(3.5))
      e.dot('poison', (dead.poison.dps * Math.min(100, t.poisonSpread)) / 100, 4, P);
    g.fx.ring(dead.p.x, dead.p.z, 3.5, 0x60d040, 0.5);
  }
  // Huyết Bạo: hạ địch có lúc nổ xác
  if (t.corpseBlast && Math.random() * 100 < t.corpseBlast) {
    g.fx.ring(dead.p.x, dead.p.z, 3, 0xd03030, 0.5);
    g.fx.dust(dead.p.x, dead.p.z, 0xc02020, 6, 0.6);
    const r = P.roll(0.8);
    for (const e of near(3)) e.hurt(r.d, P, { crit: r.crit });
  }
  if (t.burnBlast && dead.burn && dead.burn.t > 0) {
    g.fx.ring(dead.p.x, dead.p.z, 3, 0xff7030, 0.6);
    g.fx.dust(dead.p.x, dead.p.z, 0xff7030, 6, 0.6);
    const r = P.roll(t.burnBlast / 100);
    for (const e of near(3)) e.hurt(r.d, P, { crit: r.crit, dot: 'burn' });
  }
}

// ---------------------------------------------------------------- skills
export function castSkill(g, pl, S, mult, lvl, tx, tz, d) {
  const quick = ['dash', 'blink', 'buff', 'heal', 'summon'].includes(S.type),
    delay = d * (quick ? 0.15 : 0.38),
    stat = pl.C.basic.stat;
  const enemies = () => g.enemies.filter((e) => e.alive);
  const hit = (e) => {
    const r = pl.roll(mult, stat);
    pl.strike(e, r, S, lvl);
  };
  pl.after(delay, () => {
    const x = pl.p.x,
      z = pl.p.z,
      face = pl.face,
      fx = Math.sin(face),
      fz = Math.cos(face);
    if (S.type === 'proj') {
      const n =
        (S.count || 1) +
        (pl.t.extraProj && Math.random() * 100 < pl.t.extraProj
          ? Math.max(1, Math.round((S.count || 1) * 0.3))
          : 0);
      for (let k = 0; k < n; k++) {
        const a = S.ring
          ? face + (k / n) * Math.PI * 2
          : face + (n > 1 ? (k / (n - 1) - 0.5) * S.spread * 2 : 0);
        g.shoot({
          from: pl,
          x,
          z,
          tx: x + Math.sin(a) * 10,
          tz: z + Math.cos(a) * 10,
          speed: S.speed,
          range: S.range,
          radius: S.radius,
          pierce: S.pierce || 0,
          team: 'player',
          fx: S.fx,
          color: S.color,
          dmg: () => pl.roll(mult, stat),
          onHit: (t, r) => pl.strike(t, r, S, lvl),
        });
      }
    } else if (S.type === 'aoe') {
      g.fx.ring(x, z, S.radius, S.color);
      g.fx.ring(x, z, S.radius * 0.7, S.color, 0.3, 1);
      for (const e of enemies()) if (dist(pl, e) < S.radius + e.radius) hit(e);
    } else if (S.type === 'cone') {
      g.fx.arc(x, z, face, S.radius, (S.angle * Math.PI) / 180, S.color);
      for (const e of enemies()) {
        const dx = e.p.x - x,
          dz = e.p.z - z,
          dd = Math.hypot(dx, dz);
        if (dd > S.radius + e.radius) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / (dd || 1))));
        if (ang * 2 <= (S.angle * Math.PI) / 180 || dd < 1) hit(e);
      }
    } else if (S.type === 'line') {
      g.fx.thrust(x, z, face, S.length, S.color);
      for (const e of enemies()) {
        const dx = e.p.x - x,
          dz = e.p.z - z,
          along = dx * fx + dz * fz,
          side = Math.abs(dx * fz - dz * fx);
        if (along > -0.3 && along < S.length + e.radius && side < S.width / 2 + e.radius) hit(e);
      }
    } else if (S.type === 'dash') {
      // rush along the ground (stopping at walls), hitting each thing passed once
      const seen = new Set();
      let left = Math.min(S.dist, Math.hypot(tx - x, tz - z) + 0.5),
        t = 0;
      const step = () => {
        const s = Math.min(left, 0.6);
        left -= s;
        const moved = g.world.slide(pl.p, fx * s, fz * s, 0.3);
        g.fx.dust(pl.p.x, pl.p.z, S.elem === 'fire' ? 0xff8040 : 0xd8c098, 1, 0.35);
        for (const e of enemies())
          if (!seen.has(e) && dist(pl, e) < S.radius + e.radius) {
            seen.add(e);
            hit(e);
          }
        if (left > 0 && moved && t++ < 30) pl.after(0.016, step);
      };
      step();
    } else if (S.type === 'blink') {
      g.fx.smoke(x, z, S.radius);
      for (const e of enemies())
        if (dist(pl, e) < S.radius + 1) e.slowT = Math.max(e.slowT, S.slow);
      let k = Math.min(S.dist, Math.hypot(tx - x, tz - z));
      let nx = x + fx * k,
        nz = z + fz * k;
      while (k > 0 && !g.world.walk(nx, nz)) {
        k -= 0.5;
        nx = x + fx * k;
        nz = z + fz * k;
      }
      pl.p.x = nx;
      pl.p.z = nz;
      g.fx.smoke(nx, nz, 1.2);
    } else if (S.type === 'rain') {
      // a warning on the spot, then blows falling on it
      let px = tx,
        pz = tz;
      const dd = Math.hypot(px - x, pz - z);
      if (dd > S.range) {
        px = x + ((px - x) / dd) * S.range;
        pz = z + ((pz - z) / dd) * S.range;
      }
      g.fx.warn(px, pz, S.radius, 0.45, S.color);
      for (let k = 0; k < S.ticks; k++)
        pl.after(0.45 + k * S.every, () => {
          const a = Math.random() * 6.28,
            r = Math.random() * S.radius * 0.7;
          g.fx.fall(
            S.ticks === 1 ? px : px + Math.cos(a) * r,
            S.ticks === 1 ? pz : pz + Math.sin(a) * r,
            S.fall,
            S.color,
            S.ticks === 1 ? S.radius : 1,
          );
          if (S.ticks === 1) {
            g.shake(0.5);
            g.fx.ring(px, pz, S.radius, S.color, 0.5);
          }
          for (const e of enemies())
            if (Math.hypot(e.p.x - px, e.p.z - pz) < S.radius + e.radius) hit(e);
        });
    } else if (S.type === 'buff') {
      pl.addBuff(S, lvl);
      g.fx.ring(x, z, 2.2, S.color, 0.7);
      g.fx.ring(x, z, 1.4, S.color, 0.5, 1.2);
      g.say(`${S.name}!`);
      if (S.stunAround)
        for (const e of enemies())
          if (dist(pl, e) < S.stunAround) e.stun = Math.max(e.stun, 1.5 * (e.boss ? 0.3 : 1));
    } else if (S.type === 'heal') {
      const h = Math.round(pl.maxLife * at(S.heal, lvl));
      pl.life = Math.min(pl.maxLife, pl.life + h);
      g.num(x, 2, z, '+' + h, 'heal');
      g.fx.ring(x, z, 2, S.color, 0.8);
    } else if (S.type === 'summon') {
      g.summon(S, lvl, tx, tz);
    }
  });
}

// ---------------------------------------------------------------- enemies
const LOOKHUE = [0.02, 0.06, 0.1, 0.55, 0.62];
// a person: build, face, hair, skin, clothes and the little things they wear, all varied (rig/looks.js)
const dressPerson = (ch, D) =>
  dressAny(
    ch,
    {
      looks: D.looks,
      weapon: D.weapon,
      role: D.role || (D.ai === 'boss' || D.boss ? 'hero' : 'bandit'),
      seed: D.seed,
      bald: D.bald,
      age: D.age,
      shape: D.shape,
    },
    weaponDef,
  );
// vệt bóng tròn dưới chân (dùng chung geometry/material cho mọi quái)
let BLOB = null;
function blobShadow() {
  if (!BLOB) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      gr = x.createRadialGradient(32, 32, 4, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(1.4, 1.4),
      mat = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
      });
    geo.userData.keep = mat.userData.keep = true;
    BLOB = { geo, mat };
  }
  const m = new THREE.Mesh(BLOB.geo, BLOB.mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = -1;
  return m;
}
export async function makeEnemy(g, id, level, { champion = 0, boss = false, rboss = false, x, z }) {
  const D = ENEMIES[id],
    M = D.monster ? MONSTERS[D.monster] : null,
    ch = new Character(g.lib, M ? M.sex : D.sex || (Math.random() < 0.85 ? 'male' : 'female'));
  if (M) await becomeMonster(ch, D.monster, weaponDef);
  else await dressPerson(ch, D);
  const e = new Enemy(g, ch, id, level, { champion, boss, rboss });
  // quái thường không đổ bóng thật (mỗi con ~14 nghìn tam giác, vẽ bóng gấp đôi công vẽ): dùng vệt bóng tròn rẻ
  if (!e.boss) {
    e.root.traverse((o) => o.isMesh && (o.castShadow = false));
    e.root.add(blobShadow());
  }
  e.p.set(x, 0, z);
  e.home = { x, z };
  e.face = Math.random() * 6.28;
  e.root.rotation.y = e.face;
  return e;
}
export class Enemy extends Actor {
  constructor(g, ch, id, level, { champion, boss, rboss }) {
    super(g, ch);
    const D = (this.D = ENEMIES[id]);
    this.id = id;
    this.level = level;
    this.boss = boss || !!D.boss;
    this.champion = champion;
    const lf = Math.pow(1 + 0.25 * (level - 1), 1.6),
      df = Math.pow(1 + 0.15 * (level - 1), 1.3); // (gentle enough to go on to level 40 and beyond)
    // từ cấp 15 quái khỏe dần (đồ cấp cao + treo máy dùng chiêu liên tục khiến cấp 20–30 không còn ai chết):
    // mỗi cấp trên 15 thêm 4% máu, 5% sát thương; tối đa +120% máu, +150% sát thương ở cấp 45
    // (cấp 30: +60% máu, +75% sát thương). Kinh nghiệm bù theo (xem this.xp) để lên cấp không chậm đi.
    const late = Math.min(30, Math.max(0, level - 15));
    this.maxLife = Math.round(D.life * lf * (1 + late * 0.04));
    const early = level < 7 ? 0.65 + (level - 1) * 0.06 : 1 + late * 0.05; // (đầu game bớt khó: cấp 1 đánh nhẹ 35%)
    this.dmg = [D.dmg[0] * df * early, D.dmg[1] * df * early];
    this.speedBase = D.speed;
    this.aspd = 1;
    this.armor = 0;
    this.slowOnHit = 0;
    this.fireDmg = 0;
    this.affixes = [];
    this.name = D.name;
    this.xp = Math.round(D.xp * Math.pow(1 + 0.2 * (level - 1), 1.7) * XP_MUL * (1 + late * 0.02));
    if (champion) {
      const keys = Object.keys(AFFIXES);
      for (let i = 0; i < (Math.random() < 0.4 ? 2 : 1); i++) {
        const k = keys[Math.floor(Math.random() * keys.length)];
        if (!this.affixes.includes(k)) this.affixes.push(k);
      }
      this.maxLife *= 2.5;
      this.xp *= 3;
      this.name = 'Tinh anh ' + D.name;
      for (const k of this.affixes) {
        const A = AFFIXES[k];
        if (A.life) this.maxLife *= A.life;
        if (A.speed) this.speedBase *= A.speed;
        if (A.aspd) this.aspd *= A.aspd;
        if (A.dmg) {
          this.dmg[0] *= A.dmg;
          this.dmg[1] *= A.dmg;
        }
        if (A.slow) this.slowOnHit = A.slow;
        if (A.fire) this.fireDmg = A.fire * df;
        if (A.armor) this.armor = A.armor;
      }
      ch.shape.height *= 1.12;
      this.aura = g.fx.aura(AFFIXES[this.affixes[0]].color || 0x6c8cff, 1.0);
    }
    // boss ngẫu nhiên: quái thường hóa bá chủ (2 dị năng, chiêu lớn ngẫu nhiên, gọi đàn em cùng loại)
    if (rboss && !D.boss) {
      this.boss = true;
      const keys = Object.keys(AFFIXES)
        .sort(() => Math.random() - 0.5)
        .slice(0, 2);
      this.affixes = keys;
      this.maxLife *= 14;
      this.dmg = [this.dmg[0] * 1.7, this.dmg[1] * 1.7];
      this.xp *= 12;
      for (const k of keys) {
        const A = AFFIXES[k];
        if (A.life) this.maxLife *= Math.sqrt(A.life);
        if (A.speed) this.speedBase *= A.speed;
        if (A.aspd) this.aspd *= A.aspd;
        if (A.dmg) {
          this.dmg[0] *= A.dmg;
          this.dmg[1] *= A.dmg;
        }
        if (A.slow) this.slowOnHit = A.slow;
        if (A.fire) this.fireDmg = A.fire * df;
        if (A.armor) this.armor = A.armor * 0.6;
      }
      const all = ['charge', 'stomp', 'nova', 'summon'];
      this.moves = all.sort(() => Math.random() - 0.5).slice(0, 2);
      this.summonKind = id;
      this.special = 3;
      const T = ['Bá Chủ', 'Ma Đầu', 'Huyết Thủ', 'Độc Nhãn', 'Thiết Diện', 'Quỷ Vương'];
      this.name = `${T[Math.floor(Math.random() * T.length)]} ${D.name} (${keys.map((k) => AFFIXES[k].name).join(', ')})`;
      ch.shape.height *= 1.3;
    }
    if (this.boss) {
      this.aura = g.fx.aura(0xc8963a, 1.6);
      this.radius = 0.9;
    }
    if (D.hero != null) {
      this.hero = D.hero;
      this.maxLife *= 3;
      this.life = this.maxLife;
      this.aura = g.fx.aura(0xff4060, 1.2);
      this.radius = 0.5;
    }
    this.special = D.special ? 3 + Math.random() * 3 : 1e9;
    if (D.monster === 'troll') this.radius = 0.75;
    this.maxLife = Math.round(this.maxLife);
    this.life = this.maxLife;
    this.state = 'idle';
    this.think = Math.random();
    this.atkCd = 0;
    const M = D.monster ? MONSTERS[D.monster] : null;
    this.stance = M ? M.stance : (WEAPONS[D.weapon] || WEAPONS.none).stance;
    this.walkClip = M ? M.walk : 'Walk_Loop';
    this.runClip = M ? M.walk : 'Jog_Fwd_Loop';
    this.anim(this.stance);
  }
  get speed() {
    return this.speedBase * (this.slowT > 0 ? 0.5 : 1);
  }
  // who to go for: the hero, or a summoned ally that is nearer
  target() {
    const P = this.g.player;
    let best = P.alive ? P : null,
      bd = best ? dist(this, P) : 1e9;
    for (const a of this.g.allies)
      if (a.alive) {
        const d = dist(this, a) + 1.5;
        if (d < bd) {
          bd = d;
          best = a;
        }
      }
    return best;
  }
  update(dt) {
    this.tick(dt);
    if (this.aura) this.aura.position.set(this.p.x, 0.06, this.p.z);
    if (!this.alive) {
      this.deadT += dt;
      if (this.deadT > 6) this.p.y -= dt * 0.5;
      if (this.deadT > 9) this.g.removeEnemy(this);
      return;
    }
    this.atkCd -= dt;
    this.think -= dt;
    if (this.busy > 0 || this.stun > 0) {
      this.ch.walking = false;
      return;
    }
    const P = this.target() || this.g.player,
      d = P.alive ? dist(this, P) : 1e9,
      ai = this.D.ai;
    // waking: the hero or an ally near, or hurt; giving up: too far from home
    if (this.state === 'idle' && d < (this.boss ? 13 : 11) && !this.g.inTown) this.wake();
    if (
      this.state === 'hunt' &&
      (Math.hypot(this.p.x - this.home.x, this.p.z - this.home.z) > 32 ||
        !P.alive ||
        (this.g.inTown && P === this.g.player))
    ) {
      this.state = 'home';
      this.path = null;
    }
    let moving = false,
      sp = this.speed;
    if (this.state === 'idle') {
      // drift about near home
      if (this.think <= 0) {
        this.think = 2 + Math.random() * 4;
        const a = Math.random() * 6.28,
          r = Math.random() * 4;
        this.wander = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r };
      }
      if (this.wander && this.g.world.walk(this.wander.x, this.wander.z)) {
        moving = !this.stepTo(this.wander.x, this.wander.z, sp * 0.35, dt);
        if (!moving) this.wander = null;
      }
      sp *= 0.35;
    } else if (this.state === 'home') {
      if (!this.path)
        this.path = this.g.world.path(this.p.x, this.p.z, this.home.x, this.home.z) || [];
      moving = !this.follow(sp, dt);
      if (!moving) {
        this.state = 'idle';
        this.life = this.maxLife;
      }
    } else if (this.state === 'hunt') {
      const rng = this.D.range + P.radius + this.radius;
      if (this.special <= 0 && d < (this.boss ? 12 : 7) && P === this.g.player) {
        this.bossMove(P, d);
        return;
      }
      this.special -= dt;
      if (ai === 'ranged' && d < 4.5) {
        this.lookAt(P.p.x, P.p.z);
        const ax = this.p.x - (P.p.x - this.p.x),
          az = this.p.z - (P.p.z - this.p.z);
        moving = !this.stepTo(ax, az, sp, dt);
        this.face += Math.PI;
      } else if (
        d <= rng &&
        (ai !== 'ranged' || this.g.world.clear(this.p.x, this.p.z, P.p.x, P.p.z))
      ) {
        if (this.atkCd <= 0) this.attack(P);
        else this.lookAt(P.p.x, P.p.z);
      } else {
        this.re = (this.re || 0) - dt;
        if (!this.path || this.re <= 0) {
          this.path = this.g.world.path(this.p.x, this.p.z, P.p.x, P.p.z, 2500) || [
            { x: P.p.x, z: P.p.z },
          ];
          this.re = 0.5 + Math.random() * 0.3;
        }
        if (ai === 'hopper') sp *= Math.max(0.15, Math.sin(this.g.time * 5 + this.home.x)) * 1.6; // it moves in hops
        if (ai === 'flyer') sp *= 1 + 0.6 * Math.sin(this.g.time * 6 + this.home.z); // in swoops
        moving = !this.follow(sp, dt);
      }
    }
    this.ch.walking = moving;
    if (this.busy <= 0)
      this.anim(moving ? (this.state === 'idle' ? this.walkClip : this.runClip) : this.stance, {
        speed: moving ? Math.max(0.6, sp / 3.2) : 1,
      });
  }
  wake() {
    if (this.state === 'hunt' || !this.alive) return;
    this.state = 'hunt';
    this.path = null;
    for (const o of this.g.enemies)
      if (o !== this && o.alive && o.state === 'idle' && dist(this, o) < 8) o.wake();
  }
  attack(P) {
    this.lookAt(P.p.x, P.p.z);
    const clip = this.D.attack[Math.floor(Math.random() * this.D.attack.length)],
      d = this.act(clip, this.aspd * 1.05, 0.9);
    this.atkCd = d + 0.5 + Math.random() * 0.6;
    this.after(d * 0.45, () => {
      if (this.D.proj && P === this.g.player)
        this.g.shoot({
          from: this,
          x: this.p.x,
          z: this.p.z,
          tx: P.p.x,
          tz: P.p.z,
          speed: this.D.proj.speed,
          range: this.D.range + 3,
          radius: 0.5,
          team: 'enemy',
          fx: this.D.proj.fx,
          color: this.D.proj.color,
          dmg: () => ({ d: this.roll() }),
          slow: this.slowOnHit,
        });
      else if (P.alive && dist(this, P) <= this.D.range + P.radius + this.radius + 0.5) {
        P.hurt(this.roll() + this.fireDmg, this, { slow: this.slowOnHit, melee: !this.D.proj });
        this.g.fx.spark(P.p.x, 1.1, P.p.z, 0xff6040);
      }
    });
  }
  roll() {
    return Math.round(this.dmg[0] + Math.random() * (this.dmg[1] - this.dmg[0]));
  }
  // a big move, one of the enemy's specials: a charge, a stomp (a red circle, then the ground shakes), a ring of shots, minions called up
  bossMove(P, d) {
    const moves = this.moves || this.D.special || ['charge', 'stomp'];
    let m = moves[Math.floor(Math.random() * moves.length)];
    if (m === 'charge' && d <= 5) m = moves.find((x) => x !== 'charge') || 'stomp';
    this.special = (this.boss ? 5 : 7) + Math.random() * 3;
    this.lookAt(P.p.x, P.p.z);
    const g = this.g,
      x = this.p.x,
      z = this.p.z;
    if (m === 'charge') {
      const dd = this.act('Sword_Dash', 0.8, 1);
      const fx = Math.sin(this.face),
        fz = Math.cos(this.face);
      let left = Math.min(14, d + 2),
        hit = false;
      g.fx.warn(x + (fx * left) / 2, z + (fz * left) / 2, 1.6, 0.4, 0xff8020);
      const step = () => {
        const s = Math.min(left, 0.55);
        left -= s;
        const ok = g.world.slide(this.p, fx * s, fz * s, 0.5);
        g.fx.dust(this.p.x, this.p.z, 0xc8a878, 1, 0.6);
        if (!hit && P.alive && dist(this, P) < 1.8) {
          hit = true;
          P.hurt(this.roll() * 1.3, this);
          P.stun = 0.6;
          g.shake(0.5);
        }
        if (left > 0 && ok) this.after(0.016, step);
      };
      this.after(0.35, step);
      this.busy = dd * 0.8;
    } else if (m === 'stomp') {
      const r = this.boss ? 5 : 3.5;
      g.fx.warn(x, z, r, 1.0);
      this.act(this.boss ? 'Sword_Heavy_Combo' : 'Melee_Hook', 0.9, 1);
      this.after(1.0, () => {
        g.fx.ring(x, z, r + 0.5, 0xff8040, 0.6);
        g.fx.dust(x, z, 0xc8a878, 14, 0.8);
        g.shake(this.boss ? 0.7 : 0.35);
        for (const T of [P, ...g.allies])
          if (T.alive && Math.hypot(T.p.x - x, T.p.z - z) < r + T.radius)
            T.hurt(this.roll() * (this.boss ? 1.5 : 1.2), this);
      });
    } else if (m === 'nova') {
      this.act(this.D.attack[0], 0.8, 1);
      const pr = this.D.proj || { fx: 'wind', color: 0xc080ff, speed: 11 };
      g.fx.warn(x, z, 2, 0.5, pr.color);
      this.after(0.55, () => {
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          g.shoot({
            from: this,
            x,
            z,
            tx: x + Math.sin(a) * 10,
            tz: z + Math.cos(a) * 10,
            speed: pr.speed,
            range: 12,
            radius: 0.5,
            team: 'enemy',
            fx: pr.fx,
            color: pr.color,
            dmg: () => ({ d: Math.round(this.roll() * 0.7) }),
          });
        }
      });
    } else if (m === 'summon') {
      this.act('Spell_Simple_Shoot', 0.9, 1);
      g.fx.ring(x, z, 3, 0xa0ff80, 0.8);
      this.after(0.6, () => {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * 6.28;
          g.spawnEnemy(
            this.summonKind || this.D.summon,
            Math.max(1, this.level - 1),
            x + Math.cos(a) * 2.5,
            z + Math.sin(a) * 2.5,
          );
        }
      });
    }
  }
  hurt(n, src, opts = {}) {
    if (!this.alive) return;
    // Phá Giáp: bỏ qua một phần giáp của địch (tối đa 60%)
    const pierce = src && src.t ? Math.min(60, src.t.pierce || 0) / 100 : 0;
    n = Math.max(1, Math.round(n * (1 - this.armor * (1 - pierce))));
    this.life -= n;
    this.g.num(
      this.p.x,
      this.boss ? 3.2 : 2.1,
      this.p.z,
      n,
      opts.crit ? 'crit' : opts.dot ? (opts.dot === 'burn' ? 'hurt' : 'heal') : '',
    );
    if (src && src.t && src.t.leech && !opts.dot)
      src.life = Math.min(src.maxLife, src.life + (n * src.t.leech) / 100);
    // Hấp Tinh: hút nội lực (tối đa 10%)
    if (src && src.t && src.t.manaLeech && !opts.dot)
      src.mana = Math.min(src.maxMana, src.mana + (n * Math.min(10, src.t.manaLeech)) / 100);
    if (opts.stun) this.stun = Math.max(this.stun, opts.stun * (this.boss ? 0.3 : 1));
    if (opts.slow) this.slowT = Math.max(this.slowT, opts.slow);
    if (opts.knock && !this.boss && opts.from) {
      const dx = this.p.x - opts.from.p.x,
        dz = this.p.z - opts.from.p.z,
        l = Math.hypot(dx, dz) || 1;
      this.g.world.slide(this.p, (dx / l) * opts.knock, (dz / l) * opts.knock, 0.3);
    }
    this.wake();
    if (src === this.g.player) this.g.hover(this);
    if (this.life <= 0) return this.die(src);
    if (!opts.dot && this.busy <= 0 && Math.random() > (this.D.poise || 0.3) && !this.boss) {
      this.act('Hit_Chest', 1.5, 0.6);
    }
  }
  die(src) {
    this.life = 0;
    this.alive = false;
    this.deadT = 0;
    this.act('Death01', 1, 99);
    this.ch.walking = false;
    if (this.aura) {
      this.g.scene.remove(this.aura);
      this.g.lib.release(this.aura);
      this.aura = null;
    }
    const P = this.g.player;
    // hạ địch: mọi chiêu hồi nhanh thêm (Tuyết Lạc Vô Thanh…)
    if (P.t.killCd)
      for (const k of Object.keys(P.cds)) P.cds[k] = Math.max(0, P.cds[k] - P.t.killCd);
    killEffects(this.g, P, this);
    P.gainXp(
      Math.round(
        this.xp *
          Math.max(0.2, 1 - Math.max(0, P.level - this.level - 3) * 0.15) *
          (1 + (P.t.xpPct || 0) / 100),
      ),
    );
    const gd = gemDrop({ boss: this.boss, champion: this.champion, level: this.level });
    if (gd) this.g.drop({ gem: gd }, this.p.x, this.p.z);
    for (const dr of rollDrops(this.level, {
      boss: this.boss,
      champion: this.champion,
      find: P.t.find || 0,
      kind: kindOf(P.cls),
    }))
      this.g.drop(dr, this.p.x, this.p.z);
    if (this.boss) this.g.bossDown(this);
    if (this.hero != null) this.g.heroDown(this);
    else if (this.boss) this.g.renown(Math.round(this.level * 6), this.name);
    else if (this.champion) this.g.renown(Math.max(1, Math.round(this.level / 3)), null);
    if (this.pack && --this.pack.left <= 0) {
      this.pack.cleared = true;
      this.pack.clearedAt = this.g.time; // (để hồi sinh sau, xem main.respawnPacks)
    }
    const D = this.g.daily;
    if (D) {
      D.on('kill');
      if (this.boss) D.on('boss');
      else if (this.champion) D.on('elite');
    }
  }
}

// ---------------------------------------------------------------- the player's summoned allies
const SHADOW = {
  name: 'Phân Thân',
  life: 18,
  dmg: [3, 6],
  speed: 5,
  range: 9,
  attack: ['OverhandThrow'],
  proj: { speed: 20, fx: 'dart', color: 0xa080ff },
};
export async function makeAlly(g, kind, lvl, x, z) {
  const P = g.player,
    D = kind === 'shadow' ? SHADOW : ENEMIES[kind],
    M = kind === 'shadow' ? null : MONSTERS[ENEMIES[kind].monster];
  const ch = new Character(g.lib, M ? M.sex : P.sex);
  if (M) await becomeMonster(ch, ENEMIES[kind].monster, weaponDef);
  else {
    await dressPerson(
      ch,
      {
        body: ['Ranger_Body'],
        legs: ['Ranger_Legs'],
        feet: ['Ranger_Feet_Boots'],
        head: ['Ranger_Head_Hood'],
        arms: ['Ranger_Arms'],
        dark: true,
        hue: [0.75],
      },
      'anqi',
    );
  }
  if (kind === 'bull') ch.shape.height *= 0.85;
  const a = new Ally(g, ch, kind, D, lvl, M);
  a.p.set(x, 0, z);
  a.face = P.face;
  a.root.rotation.y = a.face;
  return a;
}
export class Ally extends Actor {
  constructor(g, ch, kind, D, lvl, M) {
    super(g, ch);
    const P = g.player,
      k = 1 + (P.t.summonPct || 0) / 100;
    this.kind = kind;
    this.D = D;
    this.ally = true;
    this.name = D.name;
    this.maxLife = Math.round(
      D.life * (1 + P.level * 0.25) * (1 + lvl * 0.12) * k * (kind === 'bull' ? 0.25 : 1),
    );
    this.life = this.maxLife;
    this.dmgK = (1 + P.level * 0.15) * (1 + lvl * 0.1) * k;
    this.atkCd = 0;
    this.radius = kind === 'bull' ? 0.8 : 0.45;
    this.stance = M ? M.stance : 'Idle_Loop';
    this.moveClip = M ? M.walk : 'Jog_Fwd_Loop';
    this.anim(this.stance);
    this.ring = g.fx.aura(0x60e080, kind === 'bull' ? 1.2 : 0.7);
  }
  update(dt) {
    this.tick(dt);
    const g = this.g,
      P = g.player;
    this.ring.position.set(this.p.x, 0.06, this.p.z);
    if (!this.alive) return;
    this.left -= dt;
    this.atkCd -= dt;
    if (this.left <= 0 || !P.alive) return this.die();
    if (this.busy > 0 || this.stun > 0) {
      this.ch.walking = false;
      return;
    }
    // the nearest enemy near the master; else back to the master's side
    let e = null,
      bd = 13;
    for (const o of g.enemies)
      if (o.alive && dist(o, P) < 16) {
        const d = dist(o, this);
        if (d < bd) {
          bd = d;
          e = o;
        }
      }
    let moving = false;
    const sp = this.D.speed * (this.kind === 'jiangshi' ? 1.6 : 1.15);
    if (e) {
      const rng = this.D.range + e.radius + this.radius;
      if (bd <= rng && (!this.D.proj || g.world.clear(this.p.x, this.p.z, e.p.x, e.p.z))) {
        if (this.atkCd <= 0) this.attack(e);
        else this.lookAt(e.p.x, e.p.z);
      } else {
        this.re = (this.re || 0) - dt;
        if (!this.path || this.re <= 0) {
          this.path = g.world.path(this.p.x, this.p.z, e.p.x, e.p.z, 2000) || [
            { x: e.p.x, z: e.p.z },
          ];
          this.re = 0.5;
        }
        moving = !this.follow(sp, dt);
      }
    } else if (dist(this, P) > 3.5) {
      this.re = (this.re || 0) - dt;
      if (!this.path || this.re <= 0) {
        this.path = g.world.path(this.p.x, this.p.z, P.p.x, P.p.z, 2000) || [];
        this.re = 0.6;
      }
      moving = !this.follow(Math.max(sp, P.speed * 1.05), dt);
    }
    this.ch.walking = moving;
    if (this.busy <= 0) this.anim(moving ? this.moveClip : this.stance);
  }
  attack(e) {
    const g = this.g,
      P = g.player;
    this.lookAt(e.p.x, e.p.z);
    const clip = this.D.attack[Math.floor(Math.random() * this.D.attack.length)],
      d = this.act(clip, 1.1, 0.9);
    this.atkCd = d + 0.3;
    const dmg = () =>
      Math.round((this.D.dmg[0] + Math.random() * (this.D.dmg[1] - this.D.dmg[0])) * this.dmgK);
    const land = (t, n) => {
      t.hurt(n, this, {});
      if (P.t.summonLeech) P.life = Math.min(P.maxLife, P.life + (n * P.t.summonLeech) / 100);
    };
    this.after(d * 0.45, () => {
      if (this.D.proj)
        g.shoot({
          from: this,
          x: this.p.x,
          z: this.p.z,
          tx: e.p.x,
          tz: e.p.z,
          speed: this.D.proj.speed,
          range: this.D.range + 3,
          radius: 0.5,
          team: 'player',
          fx: this.D.proj.fx,
          color: this.D.proj.color,
          dmg: () => ({ d: dmg() }),
          onHit: (t, r) => land(t, r.d),
        });
      else if (e.alive && dist(this, e) <= this.D.range + e.radius + this.radius + 0.6) {
        land(e, dmg());
        g.fx.spark(e.p.x, 1.1, e.p.z, 0x80ff80);
      }
    });
  }
  hurt(n, src, opts = {}) {
    if (!this.alive) return;
    this.life -= n;
    this.g.num(this.p.x, 2, this.p.z, n, 'xp');
    if (opts.slow) this.slowT = Math.max(this.slowT, opts.slow);
    if (this.life <= 0) this.die();
  }
  die() {
    if (!this.alive) return;
    this.alive = false;
    this.act('Death01', 1, 99);
    this.g.fx.smoke(this.p.x, this.p.z, 1);
    this.g.scene.remove(this.ring);
    this.g.after(2.5, () => this.g.removeAlly(this));
  }
}

// ---------------------------------------------------------------- townsfolk
export async function makeNPC(g, def) {
  if (def.role === 'stash') {
    // a great iron-bound chest, not a person
    const root = new THREE.Group(),
      wood = new THREE.MeshToonMaterial({ color: 0x6a3a1a }),
      iron = new THREE.MeshToonMaterial({ color: 0x3a3a40 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.9), wood);
    box.position.y = 0.4;
    box.castShadow = true;
    root.add(box);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.5, 12, 1, false, 0, Math.PI),
      wood,
    );
    lid.rotation.z = Math.PI / 2;
    lid.rotation.y = Math.PI / 2;
    lid.position.y = 0.8;
    lid.castShadow = true;
    root.add(lid);
    for (const x of [-0.55, 0, 0.55]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.94), iron);
      band.position.set(x, 0.43, 0);
      root.add(band);
    }
    const lock = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.22, 0.06),
      new THREE.MeshToonMaterial({ color: 0xd4a83a }),
    );
    lock.position.set(0, 0.62, 0.47);
    root.add(lock);
    root.position.set(def.at[0], 0, def.at[1]);
    root.rotation.y = 0.6;
    const W = g.world.W;
    for (let dz = -1; dz <= 0; dz++)
      for (let dx = -1; dx <= 0; dx++)
        g.world.block[Math.floor(def.at[1] + dz) * W + Math.floor(def.at[0] + dx)] = 1;
    return {
      def,
      ch: null,
      root,
      p: root.position,
      name: def.name,
      role: 'stash',
      npc: true,
      radius: 0.8,
    };
  }
  const L = def.look,
    ch = new Character(g.lib, L.sex || 'male'),
    pre = L.sex === 'female' ? 'Female_' : 'Male_';
  for (const slot of ['body', 'arms', 'legs', 'feet'])
    await ch.wear(
      slot,
      L[slot]
        ? [pre + L[slot]]
        : slot === 'body'
          ? []
          : [
              pre +
                (slot === 'arms'
                  ? 'Peasant_Arms'
                  : slot === 'legs'
                    ? 'Peasant_Legs'
                    : 'Peasant_Feet'),
            ],
    );
  for (const [k, v] of Object.entries(L.dye || {})) ch.dyes[k].value.set(...v);
  await ch.setHair(L.hair);
  ch.hairDye.value.set(2, 0, 1);
  ch.setSkin('#e8bc98');
  if (def.weapon) ch.setWeapon(weaponDef(def.weapon));
  const n = {
    def,
    ch,
    root: ch.root,
    p: ch.root.position,
    name: def.name,
    role: def.role,
    npc: true,
    radius: 0.5,
  };
  n.p.set(def.at[0], 0, def.at[1]);
  ch.play(def.role === 'talk' ? 'Idle_Talking_Loop' : 'Idle_Loop');
  return n;
}
