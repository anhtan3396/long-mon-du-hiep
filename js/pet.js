// Linh thú đi theo (12/12): mô hình quái thu nhỏ, không đánh, không bị đánh. Hút từ xa mọi món trong tầm (13/12).
import * as THREE from 'three';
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
    // nhặt từ xa (13/12): linh thú không chạy tới món đồ. Món nào trong tầm (tính quanh chủ) thì bay về phía linh thú rồi vào túi.
    for (const [k, t] of this.skip) if (g.time > t) this.skip.delete(k);
    this.re = (this.re || 0) - dt;
    if (this.re <= 0) {
      this.re = 0.12; // mỗi nhịp hút 1 món, gần chủ trước
      const R = this.range();
      let best = null,
        bd = R;
      for (const it of g.items) {
        if ((it.pull && g.time - it.pull < 1) || this.skip.has(it) || !g.auto.canTake(it)) continue;
        const d = Math.hypot(it.x - P.p.x, it.z - P.p.z);
        if (d < bd) ((bd = d), (best = it));
      }
      if (best) this.pullIn(best);
    }
    const sp = Math.max(6, P.speed * 1.25);
    let moving = false;
    if (dP > 2.6) {
      // theo sau lưng chủ
      const tx = P.p.x - Math.sin(P.face) * 1.6,
        tz = P.p.z - Math.cos(P.face) * 1.6;
      this.stepTo(tx, tz, dP > 6 ? sp : P.speed, dt);
      moving = true;
    }
    this.ch.walking = moving;
    this.anim(moving ? this.moveClip : this.stance);
  }
  // món đồ bay vòng cung về linh thú (~0,3 giây) rồi mới vào túi; nhặt không được thì rơi lại chỗ cũ
  pullIn(it) {
    const g = this.g,
      o = it.obj,
      from = o.position.clone(),
      pet = this;
    it.pull = g.time;
    g.fx.list.push({
      o: new THREE.Object3D(),
      life: 0.3,
      t: 0,
      step: (_, k) => {
        if (!g.items.includes(it) || !it.pull) return;
        k = Math.min(1, k);
        o.position.set(
          from.x + (pet.p.x - from.x) * k,
          from.y + Math.sin(k * Math.PI) * 1.2,
          from.z + (pet.p.z - from.z) * k,
        );
        if (k >= 0.97) {
          it.pull = 0;
          g.pickUp(it);
          if (g.items.includes(it)) {
            o.position.copy(from);
            this.skip.set(it, g.time + 15);
          }
        }
      },
    });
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
