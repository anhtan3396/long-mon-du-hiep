// Linh thú đi theo (12/12): mô hình quái thu nhỏ, không đánh, không bị đánh. Chạy tới bạc / Huyền Thiết trong tầm rồi nhặt.
import { Character } from './rig/rig.js';
import { becomeMonster, MONSTERS } from './rig/monsters.js';
import { weaponDef } from './rig/weapons.js';
import { Actor } from './actors.js';
import { PET_KINDS, petRange } from './data/pets.js';

export class Pet extends Actor {
  constructor(g, ch, it) {
    super(g, ch);
    this.it = it;
    const M = MONSTERS[PET_KINDS[it.pet].monster];
    this.stance = M.stance;
    this.moveClip = M.walk;
    this.anim(this.stance);
    this.skip = new Map(); // món nhặt không được (túi đầy...): bỏ qua một lúc
    this.ring = g.fx.aura([0xd8d4cc, 0x6c8cff, 0xf0d050, 0xc8963a][it.rarity] || 0xffffff, 0.45);
  }
  update(dt) {
    this.tick(dt);
    const g = this.g,
      P = g.player;
    this.ring.position.set(this.p.x, 0.06, this.p.z);
    const dP = Math.hypot(P.p.x - this.p.x, P.p.z - this.p.z);
    // lạc xa quá (dịch chuyển, chạy nhanh): nhảy về cạnh chủ
    if (dP > 18) {
      this.p.set(P.p.x - Math.sin(P.face) * 1.5, 0, P.p.z - Math.cos(P.face) * 1.5);
      this.goal = null;
      return;
    }
    // món cần nhặt gần chủ nhất trong tầm
    this.re = (this.re || 0) - dt;
    if (this.re <= 0) {
      this.re = 0.25;
      const R = this.range();
      for (const [k, t] of this.skip) if (g.time > t) this.skip.delete(k);
      this.goal = null;
      let bd = 1e9;
      // nhặt thay chủ: mọi thứ trong tầm mà cài đặt "Nhặt những gì" cho phép (bạc, thuốc, đồ theo phẩm, linh thú)
      for (const it of g.items) {
        if (this.skip.has(it) || !g.auto.canTake(it)) continue;
        const d = Math.hypot(it.x - P.p.x, it.z - P.p.z);
        if (d < R && d < bd) ((bd = d), (this.goal = it));
      }
    }
    const sp = Math.max(6, P.speed * 1.25);
    let moving = false;
    if (this.goal && g.items.includes(this.goal)) {
      const it = this.goal;
      if (Math.hypot(it.x - this.p.x, it.z - this.p.z) < 0.7) {
        g.pickUp(it);
        if (g.items.includes(it)) this.skip.set(it, g.time + 15); // (không nhặt được: thôi một lúc)
        this.goal = null;
      } else {
        // vướng đá/tường quá 2,5 giây: linh thú "độn thổ" tới thẳng món đó
        if (this.goalOf !== it) ((this.goalOf = it), (this.goalT = 0));
        if ((this.goalT += dt) > 2.5) {
          g.fx.smoke(this.p.x, this.p.z, 0.5);
          this.p.set(it.x, 0, it.z);
        } else this.stepTo(it.x, it.z, sp, dt);
        moving = true;
      }
    } else if (dP > 2.6) {
      // theo sau lưng chủ
      const tx = P.p.x - Math.sin(P.face) * 1.6,
        tz = P.p.z - Math.cos(P.face) * 1.6;
      this.stepTo(tx, tz, dP > 6 ? sp : P.speed, dt);
      moving = true;
    }
    this.ch.walking = moving;
    this.anim(moving ? this.moveClip : this.stance);
  }
  range() {
    return petRange(this.it);
  }
}

export async function makePetActor(g, it) {
  const M = MONSTERS[PET_KINDS[it.pet].monster],
    ch = new Character(g.lib, M.sex);
  await becomeMonster(ch, PET_KINDS[it.pet].monster, weaponDef);
  ch.shape.height *= 0.5;
  const a = new Pet(g, ch, it),
    P = g.player;
  a.p.set(P.p.x - 1.2, 0, P.p.z - 1.2);
  return a;
}
