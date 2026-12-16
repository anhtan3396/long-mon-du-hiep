// 龍門武林 - an action RPG in the manner of Diablo II, on the rig3d character system. This file is the game: the scene
// and camera, input, the map and everyone on it, projectiles and drops, the shop, saving, and moving between maps.
import * as THREE from 'three';
import { Library } from './rig/rig.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { UI } from './ui.js';
import { Player, makeEnemy, makeNPC, makeAlly } from './actors.js';
import { Character } from './rig/rig.js';
import { MAPS, FIRST_MAP } from './data/maps/index.js';
import { towerDef, towerLevel, TOWER_MIN } from './data/tower.js';
import {
  CLASSES,
  skillDef,
  prereq,
  BAR,
  KEYS,
  PATHS,
  PATH_LVL,
  pathLocked,
  maxLv,
} from './data/classes.js';
import { AFFIXES } from './data/enemies.js';
import { POTIONS, BASES, SETS } from './data/items.js';
import {
  makeItem,
  makePet,
  potion,
  value,
  rollDrops,
  upgradeUnique,
  upgradeSet,
  upgradeHoles,
  pieceOf,
  makeSetItem,
  setCount,
} from './items.js';
import { makePetActor } from './pet.js';
import { Auto } from './auto.js';
import { Offline } from './offline.js';
import { Daily, today } from './daily.js';
import { forge as doForge, forgeAll as doForgeAll } from './forge.js';
import {
  socket as doSocket,
  unsocket as doUnsocket,
  merge as doMerge,
  mergeAll as doMergeAll,
  stripGems,
  bestFit,
  gemDrop,
  gemName,
  parseGem,
} from './gems.js';
import { doRebirth, doKiep, canKiep, canRebirth } from './rebirth.js';
import { HEROES, REGIONS, heroName, title } from './data/jianghu.js';
import { store } from './save/index.js';
import { Cloud } from './save/cloud.js';
import { Mobile, isTouch } from './mobile.js';
import { kindOf, canWield, sectFor, autoAlloc, score, slotFor, slotsOf, power } from './gear.js';
import { bestOutfit, OUTFIT_SLOTS } from './outfit.js';
// (13/12) quái thường hồi sinh sau 30 giây; đồ rơi trên đất tồn tại 30 giây
const RESPAWN_S = 30,
  ITEM_LIFE = 30;

const $ = (id) => document.getElementById(id);
// gom bình thuốc cùng loại trong túi/kho thành 1 ô (save cũ mỗi bình 1 ô)
function stackPotions(s) {
  for (const key of ['inv', 'stash']) {
    const arr = s[key],
      first = {};
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if (!it || !it.potion) continue;
      it.n = it.n ?? 1;
      if (key === 'inv' && it.potion === 'tp') {
        s.tp = (s.tp || 0) + it.n;
        arr[i] = null;
        continue;
      }
      const f = first[it.potion];
      if (f) {
        f.n += it.n;
        arr[i] = null;
      } else first[it.potion] = it;
    }
  }
}
export const INV = 60,
  STASH = 120; // backpack and storehouse slots

class Game {
  constructor() {
    this.AFFIXES = AFFIXES;
    this.touch = isTouch();
    const R = (this.renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }));
    // điện thoại: giảm độ phân giải render để mượt và đỡ nóng máy
    R.setPixelRatio(Math.min(this.touch ? 1.25 : 1.5, devicePixelRatio || 1));
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 200);
    this._fr = new THREE.Frustum();
    this._pv = new THREE.Matrix4();
    this._sp = new THREE.Sphere();
    this.zoom = 0.78;
    this.hemi = new THREE.HemisphereLight(0xffe8c8, 0x6a4a2a, 1.3);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd8a0, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.touch ? 1024 : 2048, this.touch ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -26,
      right: 26,
      top: 26,
      bottom: -26,
      near: 1,
      far: 80,
    });
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun, this.sun.target);
    this.torch = new THREE.PointLight(0xffc080, 0, 18, 1.2);
    this.scene.add(this.torch);
    this.mapState = {};
    this.fx = new FX(this.scene);
    this.ui = new UI(this);
    this.auto = new Auto(this);
    this.offline = new Offline(this);
    this.daily = new Daily(this);
    this.cloud = new Cloud();
    this.cloud.onChange = () => this.ui.cloudState?.();
    if (this.touch) this.mobile = new Mobile(this);
    this.enemies = [];
    this.npcs = [];
    this.items = [];
    this.shots = [];
    this.allies = [];
    this.pet = null; // linh thú đang đi theo
    this.timers = [];
    this.time = 0;
    this.shakeT = 0;
    this.mouse = new THREE.Vector2();
    this.ray = new THREE.Raycaster();
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  async boot() {
    this.lib = new Library('models/');
    let n = 0;
    await this.lib.load(() => {
      $('loading').querySelector('p').textContent = `Đang tải mô hình và động tác… ${++n}/4`;
    });
    $('loading').hidden = true;
    let saved = null;
    try {
      saved = store.load();
    } catch (e) {}
    // lưu mạng: so bản trên máy với bản trên mạng trước khi vào game
    let ask = null;
    if (this.cloud.enabled) {
      $('loading').hidden = false;
      $('loading').querySelector('p').textContent = 'Đang đồng bộ với máy chủ…';
      const r = await this.cloud.reconcile(saved);
      $('loading').hidden = true;
      if (r.use === 'remote') saved = store.save(r.data) || r.data;
      else if (r.use === 'ask') ask = r.remote;
    }
    this.ui.create(saved, (s) => this.start(s), ask);
    this.input();
    this.loop();
  }
  // ---------------------------------------------------------------- a hero into the world
  async start(s) {
    $('title').hidden = true;
    $('loading').hidden = false;
    const fresh = !!s.fresh;
    if (s.fresh) {
      const C = CLASSES[s.cls],
        first = C.tree[0].skills[0].id;
      s = {
        cls: s.cls,
        name: s.name,
        sex: s.sex,
        hair: C.look.hair === 'bald' && s.sex === 'male' ? null : s.hair,
        hairDye: [2, 0, 1],
        skin: '#e8bc98',
        level: 1,
        xp: 0,
        alloc: { str: 0, dex: 0, vit: 0, ene: 0, luk: 0 },
        points: 0,
        spoints: 1,
        skills: { [first]: 1 },
        bar: [first, null, null, null, null, null],
        tree: 2,
        gold: 30,
        inv: [potion('hp', 10), ...Array(INV - 1).fill(null)],
        stash: Array(STASH).fill(null),
        equip: C.start ? { weapon: makeItem(1, { rarity: 0, base: C.start }) } : {},
        belt: [
          { kind: 'hp', n: 12 },
          { kind: 'mp', n: 10 },
        ],
        tp: 2,
        map: FIRST_MAP,
      };
    }
    if (s.tree !== 2) {
      // a hero from before the skill trees: the three skills it had, learned and on the bar, its unspent points kept
      const C = CLASSES[s.cls],
        old = [C.tree[0].skills[0].id, C.tree[1].skills[0].id, C.tree[2].skills[0].id];
      const keep =
        {
          jian: ['jianqi', 'xuanfeng', 'qinggong'],
          qiang: ['tuci', 'hengsao', 'chongfeng'],
          anqi: ['feibiao', 'dubiao', 'yandun'],
        }[s.cls] || old;
      s.skills = s.skills || {};
      for (const id of keep) s.skills[id] = Math.max(1, s.skills[id] || 0);
      for (const id of keep) if (!skillDef(s.cls, id)) delete s.skills[id];
      s.bar = [...keep, null, null, null];
      s.tree = 2;
      s.spoints = (s.spoints || 0) + 1;
    }
    s.bar = s.bar || [];
    while (s.bar.length < BAR) s.bar.push(null); // (thanh võ học 4 → 6 ô: save cũ thêm 2 ô trống)
    s.inv = s.inv || [];
    while (s.inv.length < INV) s.inv.push(null);
    s.stash = s.stash || [];
    s.outfits = s.outfits || [null, null, null]; // 3 bộ đồ đã lưu (13/12)
    while (s.stash.length < STASH) s.stash.push(null);
    s.visited = s.visited || [s.map || FIRST_MAP];
    s.rep = s.rep || 0;
    s.prof = s.prof || {};
    s.sock = s.sock || {}; // ngọc đã khảm theo ô (13/12)
    s.gems = s.gems || {}; // túi ngọc: { id: số viên }
    // cường hóa theo ô (12/12): bản cũ cấp + nằm trên từng món → lấy cấp cao nhất mỗi ô (đang mặc, trong túi, trong kho)
    if (!s.plus) {
      s.plus = {};
      const up = (slot, it) => {
        if (it && it.plus) s.plus[slot] = Math.max(s.plus[slot] || 0, it.plus);
      };
      for (const [k, it] of Object.entries(s.equip || {})) up(k, it);
      for (const it of [...s.inv, ...s.stash]) if (it && it.slot) up(it.slot, it);
    }
    for (const it of [...s.inv, ...s.stash, ...Object.values(s.equip || {})])
      if (it && it.plus) delete it.plus;
    stackPotions(s);
    // thêm nhánh May mắn (chí mạng, né chuyển từ Thân pháp sang): save cũ được tẩy điểm miễn phí 1 lần
    s.alloc = s.alloc || { str: 0, dex: 0, vit: 0, ene: 0 };
    if (s.alloc.luk == null) {
      s.alloc.luk = 0;
      s.freeRespec = true;
      this.lukNote = true;
    }
    // thắt lưng 2 ô cố định: ô 1 máu, ô 2 nội lực, không giới hạn số bình (gom cả bình cũ trên thắt lưng và trong túi)
    if (!s.belt || s.belt.length !== 2 || s.belt[0]?.kind !== 'hp' || s.belt[1]?.kind !== 'mp') {
      const cnt = { hp: 0, mp: 0 };
      for (const b of s.belt || []) if (b && b.n && cnt[b.kind] != null) cnt[b.kind] += b.n;
      s.belt = [
        { kind: 'hp', n: cnt.hp },
        { kind: 'mp', n: cnt.mp },
      ];
    }
    s.inv = s.inv.map((it) => {
      if (it && (it.potion === 'hp' || it.potion === 'mp')) {
        s.belt[it.potion === 'hp' ? 0 : 1].n += it.n ?? 1;
        return null;
      }
      return it;
    });
    // đồ Hoàng kim cũ (chỉ số cố định, yếu hơn đồ Lam ở cấp cao): làm lại theo cấp rơi, giữ cường hóa và khóa
    s.inv = s.inv.map(upgradeUnique).map(upgradeSet).map(upgradeHoles);
    s.stash = s.stash.map(upgradeUnique).map(upgradeSet).map(upgradeHoles);
    if (s.equip)
      for (const k of Object.keys(s.equip))
        s.equip[k] = upgradeHoles(upgradeSet(upgradeUnique(s.equip[k])));
    // ngọc theo ô (bản trước, 13/12) → trả hết về túi ngọc; tự khảm sẽ khảm lại vào lỗ trên đồ
    for (const h of Object.values(s.sock || {}))
      for (const id of h || []) if (id) s.gems[id] = (s.gems[id] || 0) + 1;
    s.sock = {};
    // bản cũ: binh khí sai phái đang cầm thì cất vào túi (hoặc kho)
    if (s.equip && s.equip.weapon && !canWield(s.cls, s.equip.weapon)) {
      const w = s.equip.weapon,
        i = s.inv.indexOf(null),
        j = s.stash.indexOf(null);
      if (i >= 0) s.inv[i] = w;
      else if (j >= 0) s.stash[j] = w;
      if (i >= 0 || j >= 0) s.equip.weapon = null;
    }
    // đổi cách tính điểm tiềm năng: người chơi cũ được tẩy điểm miễn phí 1 lần
    if (!s.statV) {
      s.statV = 2;
      s.freeRespec = (s.level || 1) > 1;
    }
    // the 108 heroes' renown, level and when they were last beaten (by their number, h.i), and the talk of the 江湖
    this.jh =
      s.jh && s.jh.heroes && s.jh.heroes.length === HEROES.length
        ? s.jh
        : {
            heroes: HEROES.reduce(
              (a, h) => ((a[h.i] = { rep: h.rep, lv: h.level, down: 0 }), a),
              [],
            ),
            log: [],
          };
    this.auto.load(s.auto);
    this.towerFloor = s.towerFloor || 1;
    this.towerHome = s.towerHome || FIRST_MAP;
    this.offline.load(s);
    this.daily.load(s);
    const ch = new Character(this.lib, s.sex);
    this.player = new Player(this, ch, s);
    // save cũ (13/12): khoá sẵn các món thuộc bộ đồ đã lưu
    if (!s.lockV) this.lockOutfits();
    await this.player.dress();
    this.scene.add(ch.root);
    this.ui.buildSkills();
    $('hud').hidden = false;
    // đang ở trong tháp lúc lưu: dựng lại đúng tầng đó
    if (s.map === 'tower') MAPS.tower = towerDef(s.towerFloor || 1, s.towerHome || FIRST_MAP);
    await this.loadMap(s.map && MAPS[s.map] ? s.map : FIRST_MAP);
    $('loading').hidden = true;
    // thưởng vắng mặt: tính từ lần lưu cuối (s.at do store ghi), hiện bảng cho người chơi bấm Nhận
    if (!fresh) {
      this.offline.pending = this.offline.compute(s.at, this.player);
      if (this.offline.pending) {
        this.ui.open.R = 'offlinePane';
        this.ui.render();
      }
    }
    if (this.daily.day !== today()) this.daily.reset();
    this.ui.dailyDot();
    this.save();
    if (fresh) {
      // điện thoại: bảng ngoại hình che nửa màn hình + che cần điều khiển → không tự mở, chỉ nhắc
      if (document.body.classList.contains('touch')) {
        this.say('Chỉnh ngoại hình: bấm 👤 → Ngoại hình');
      } else {
        this.ui.open.L = 'look';
        this.ui.render();
        this.say('Chỉnh trang dung mạo trước đã (nhấn V để sửa lại bất cứ lúc nào)');
      }
    }
  }
  async loadMap(id, at = null) {
    this.ready = false;
    for (const e of this.enemies) {
      this.scene.remove(e.root);
      this.lib.release(e.root);
      if (e.aura) (this.scene.remove(e.aura), this.lib.release(e.aura));
    }
    for (const n of this.npcs) (this.scene.remove(n.root), this.lib.release(n.root));
    for (const it of this.items) (this.scene.remove(it.obj), this.lib.release(it.obj));
    for (const s of this.shots) this.scene.remove(s.obj);
    this.clearAllies();
    this.removePet();
    this.enemies = [];
    this.npcs = [];
    this.items = [];
    this.shots = [];
    this.ui.clearLabels();
    this.returnPortal = null;
    if (this.world) {
      const W = this.world,
        M = (this.mapState[this.mapId] = this.mapState[this.mapId] || {});
      M.cleared = W.packs.map((pk, k) => (pk.cleared ? k : -1)).filter((k) => k >= 0);
      M.chests = W.chests.map((c, k) => (c.opened ? k : -1)).filter((k) => k >= 0);
      M.seen = W.seen;
      W.dispose();
    }
    const D = MAPS[id],
      from = this.mapId;
    this.mapId = id;
    const W = (this.world = new World(this.scene, D).build());
    const M = id === 'tower' ? null : this.mapState[id]; // (mỗi lần vào tháp là tầng mới)
    if (M) {
      for (const k of M.cleared)
        if (W.packs[k] && !W.packs[k].hero)
          Object.assign(W.packs[k], { spawned: true, cleared: true, clearedAt: this.time });
      for (const k of M.chests) this.openChest(W.chests[k], true);
      if (M.seen && M.seen.length === W.seen.length) W.seen.set(M.seen);
    }
    this.scene.background = new THREE.Color(D.sky.bg);
    this.scene.fog = new THREE.Fog(D.sky.fog, D.sky.fogNear, D.sky.fogFar);
    this.sun.color.set(D.sky.sun);
    this.sun.intensity = D.sky.sunI;
    this.hemi.color.set(D.sky.hemi[0]);
    this.hemi.groundColor.set(D.sky.hemi[1]);
    this.hemi.intensity = D.sky.hemi[2];
    this.torch.intensity = D.style ? 14 : 0;
    const T = W.def.town;
    const people = T
      ? [
          ...T.npcs,
          {
            id: 'post',
            name: 'Mã Phu Trạm Dịch',
            role: 'travel',
            at: [T.at[0] + 7, T.at[1] - 4],
            look: {
              sex: 'male',
              hair: 'Hair_Buzzed',
              body: 'Peasant_Body',
              dye: { body: [1, 0.33, 0.5] },
            },
          },
        ]
      : [];
    for (const nd of people) {
      const n = await makeNPC(this, nd);
      this.scene.add(n.root);
      this.npcs.push(n);
    }
    this.heroesHere(W, D);
    this.smithStock = Array.from({ length: 8 }, () =>
      makeItem(Math.max(1, this.player.level + 1), {
        rarity: Math.random() < 0.6 ? 1 : 0,
        kind: kindOf(this.player.cls),
      }),
    );
    // linh thú bán ở thành: mỗi loài 1 con (Phàm/Linh), thêm 1 con Tiên giá cao
    const pl = Math.max(1, this.player.level);
    this.petStock = ['fox', 'wolf', 'bull', 'shanxiao', 'bat', 'bonelet'].map((kind) =>
      makePet(pl, { kind, tier: Math.random() < 0.35 ? 1 : 0 }),
    );
    this.petStock.push(makePet(pl, { tier: 2 }));
    // where to stand: given, else by the way back to where we came from, else in town, else at the entrance
    const P = this.player;
    if (!at) {
      const back = W.exits.find((e) => e.to === from && e.back);
      at = back
        ? { x: back.back[0], z: back.back[1] }
        : T
          ? { x: T.at[0] + 2, z: T.at[1] + 3 }
          : { x: W.entrance.x + 3, z: W.entrance.z };
    }
    if (!W.walk(at.x, at.z))
      for (let r = 1; r < 8 && !W.walk(at.x, at.z); r++)
        for (let a = 0; a < 6.28; a += 0.5)
          if (W.walk(at.x + Math.cos(a) * r, at.z + Math.sin(a) * r)) {
            at = { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r };
            break;
          }
    P.p.set(at.x, 0, at.z);
    P.order = null;
    P.path = null;
    if (id !== 'tower' && !P.visited.includes(id)) {
      P.visited.push(id);
      this.say('Nơi mới: ' + D.name);
      if (!D.style) this.renown(5 + D.level, null);
    } else this.say(D.name);
    this.ui.area(D.name, D.sub);
    this.exitLock = true;
    setTimeout(() => (this.exitLock = false), 1500);
    this.camT = P.p.clone();
    this.ready = true;
    this.syncPet();
    this.auto.arrive();
    if (this.lukNote) {
      this.lukNote = false;
      this.after(2, () =>
        this.say(
          'Có thêm chỉ số May mắn (chí mạng, né, Tầm Bảo): được tẩy điểm miễn phí 1 lần ở bảng Nhân vật',
        ),
      );
    }
  }
  // quái hồi sinh để cày: nhóm đã dọn sau RESPAWN_S giây (thủ lĩnh bản đồ 5 phút) thì sống lại,
  // chỉ khi người chơi đang ở xa (không thấy quái hiện ra trước mặt); cao thủ giang hồ không hồi sinh
  respawnPacks() {
    const P = this.player;
    if ((this.respawnT = (this.respawnT || 0) - 1) > 0) return;
    this.respawnT = 30; // (kiểm tra mỗi ~30 khung hình)
    // nhóm quái đã thức mà chưa bị đụng tới, người chơi đã đi xa: cho ngủ lại (gỡ khỏi cảnh), lúc quay lại sẽ hiện lại.
    // Trước đây quái đã thức ở mãi, đi một vòng bản đồ là vài chục con cùng tồn tại → lag dần.
    const byPack = new Map();
    for (const e of this.enemies)
      if (e.pack) (byPack.get(e.pack) || byPack.set(e.pack, []).get(e.pack)).push(e);
    for (const [pk, es] of byPack) {
      if (pk.boss || pk.rboss || pk.hero != null || pk.left !== pk.members.length) continue;
      if (es.length !== pk.members.length) continue; // (còn con đang tải dở)
      if (Math.hypot(pk.x - P.p.x, pk.z - P.p.z) < 70) continue;
      if (!es.every((e) => e.alive && e.state !== 'hunt' && e.life >= e.maxLife)) continue;
      for (const e of es) this.removeEnemy(e);
      pk.spawned = false;
    }
    const alive = this.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0);
    if (alive > 30) return; // (đủ đông rồi, chưa hồi sinh thêm)
    if (this.world.def.tower) return; // (trong tháp quái không hồi sinh)
    for (const pk of this.world.packs) {
      if (!pk.cleared || pk.hero != null) continue;
      if (this.time - (pk.clearedAt ?? -1e9) < (pk.boss ? 300 : RESPAWN_S)) continue;
      if (Math.hypot(pk.x - P.p.x, pk.z - P.p.z) < 46) continue;
      pk.cleared = false;
      pk.spawned = false;
      pk.clearedAt = null;
    }
  }
  // đồ rơi bỏ lại quá ITEM_LIFE giây thì biến mất (mọi loại: bạc, đồ, ngọc, linh thú) để khỏi chất đống gây lag
  expireItems() {
    if ((this.expT = (this.expT || 0) - 1) > 0) return;
    this.expT = 60;
    const keep = [];
    for (const it of this.items) {
      // (4c: đồ Vàng trở lên giờ hiếm, nằm đất lâu gấp 3)
      const life =
        it.item && !it.item.potion && (it.item.rarity || 0) >= 2 ? ITEM_LIFE * 3 : ITEM_LIFE;
      if (this.time - (it.t ?? this.time) < life) keep.push(it);
      else {
        this.scene.remove(it.obj);
        this.lib.release(it.obj);
        this.ui.unlabel('i' + it.uid);
      }
    }
    this.items = keep;
  }
  // packs come to life as the hero nears them (and stay)
  wakePacks() {
    const P = this.player;
    for (const pk of this.world.packs) {
      if (pk.spawned || Math.hypot(pk.x - P.p.x, pk.z - P.p.z) > 42) continue;
      pk.spawned = true;
      pk.left = pk.members.length;
      // boss ngẫu nhiên: 7% nhóm quái thường có thủ lĩnh hóa bá chủ (từ cấp 3)
      pk.rboss = !pk.boss && pk.hero == null && pk.level >= 3 && Math.random() < 0.07;
      if (pk.rboss) this.news(`Có bá chủ xuất hiện ở ${pk.zone || 'gần đây'}!`);
      pk.members.forEach(async (id, i) => {
        const a = (i / pk.members.length) * 6.28,
          r = i === 0 ? 0 : 1.6 + Math.random();
        let x = pk.x + Math.cos(a) * r,
          z = pk.z + Math.sin(a) * r;
        if (!this.world.walk(x, z)) {
          x = pk.x;
          z = pk.z;
        }
        const e = await makeEnemy(this, id, pk.level, {
          champion: i === 0 ? pk.champion : 0,
          boss: pk.boss && i === 0,
          rboss: pk.rboss && i === 0,
          x,
          z,
        });
        if (this.world.packs.includes(pk)) {
          e.pack = pk;
          this.scene.add(e.root);
          this.enemies.push(e);
        }
      });
    }
  }
  // ---------------------------------------------------------------- 江湖: renown, the 108 heroes
  renown(n, what) {
    const P = this.player,
      before = title(P.rep);
    P.rep += n;
    this.num(P.p.x, 2.6, P.p.z, `Danh vọng +${n}`, 'gold');
    if (what) this.news(`Ngươi đã đánh bại ${what}, danh vọng +${n}`);
    if (title(P.rep) !== before) {
      this.say(`Biệt hiệu giang hồ: ${title(P.rep)}`);
      this.fx.ring(P.p.x, P.p.z, 4, 0xff6040, 1);
    }
  }
  rank() {
    const r = this.player.rep;
    return 1 + this.jh.heroes.filter((h) => h.rep > r).length;
  }
  news(t) {
    this.jh.log.unshift(t);
    this.jh.log.length = Math.min(this.jh.log.length, 40);
    this.ui.news(t);
  }
  // which of the heroes are about on this map: those near its level, more likely in their home region
  heroesHere(W, D) {
    if (!W.def.town && !D.style) return;
    const now = Date.now(),
      L = D.level,
      reg = D.region;
    const can = HEROES.filter((h) => {
      const st = this.jh.heroes[h.i];
      return st.down < now && st.lv >= L - 4 && st.lv <= L + 10;
    });
    const pickOne = () => {
      if (!can.length) return null;
      const home = can.filter((h) => h.home === reg),
        list = home.length && Math.random() < 0.6 ? home : can;
      const h = list[Math.floor(Math.random() * list.length)];
      can.splice(can.indexOf(h), 1);
      return h;
    };
    for (let k = 0; k < 2; k++) {
      if (Math.random() > (k ? 0.3 : 0.65)) break;
      const h = pickOne();
      if (!h) break;
      for (let t = 0; t < 200; t++) {
        const x = 10 + Math.random() * (W.W - 20),
          z = 10 + Math.random() * (W.H - 20);
        if (
          !W.walk(x, z) ||
          (W.def.town && Math.hypot(x - W.def.town.at[0], z - W.def.town.at[1]) < 34)
        )
          continue;
        W.packs.push({
          x,
          z,
          level: Math.min(L + 6, this.jh.heroes[h.i].lv),
          zone: 'Giang hồ',
          members: [h.id],
          hero: h.i,
        });
        break;
      }
    }
  }
  heroDown(e) {
    const h = HEROES.find((x) => x.i === e.hero),
      st = this.jh.heroes[e.hero],
      gain = Math.max(20, Math.round(st.rep * 0.12));
    st.rep = Math.max(0, st.rep - Math.round(gain * 0.6));
    st.down = Date.now() + 8 * 60000;
    this.renown(gain, heroName(h));
    this.drop(
      {
        item: makeItem(e.level + 2, {
          rarity: Math.random() < 0.25 ? 3 : 2,
          kind: kindOf(this.player.cls),
        }),
      },
      e.p.x,
      e.p.z,
    );
    this.say(`${heroName(h)}: "Hảo công phu! Hậu hội hữu kỳ."`);
  }
  // the heroes are not idle: every little while some of them win renown somewhere, and the talk of it goes round
  jianghuTick() {
    const H = this.jh.heroes,
      now = Date.now();
    for (let k = 0; k < 5; k++) {
      const i = Math.floor(Math.random() * H.length),
        st = H[i];
      if (st.down > now) continue;
      st.rep += Math.round(st.lv * (0.3 + Math.random()) * 1.5);
      if (Math.random() < 0.02) st.lv++;
    }
    if (Math.random() < 0.3) {
      const top = HEROES.filter((h) => H[h.i].down < now)
          .sort((a, b) => H[b.i].rep - H[a.i].rep)
          .slice(0, 40),
        h = top[Math.floor(Math.random() * top.length)];
      if (!h) return;
      const regs = Object.values(REGIONS),
        R = regs[Math.floor(Math.random() * regs.length)],
        gain = Math.round(H[h.i].lv * (6 + Math.random() * 8));
      H[h.i].rep += gain;
      const deeds = [
        `đã san bằng một sơn trại ở ${R.name}`,
        `đã liên tiếp đánh bại bảy cao thủ ở ${R.name}`,
        `đã một mình xông vào cổ mộ ở ${R.name} và trở ra vô sự`,
        `đã thắng một trận tỉ võ ở ${R.name} chỉ sau ba chiêu`,
        `đã hộ tống xe tiêu qua ${R.name}`,
        `đã trừ khử một đại yêu ở ${R.name}`,
      ];
      this.news(
        `${heroName(h)} ${deeds[Math.floor(Math.random() * deeds.length)]}, danh vọng +${gain}`,
      );
    }
  }
  // the post station: ride to a town already been to (the further, the dearer)
  hops(a, b) {
    const d = { [a]: 0 },
      q = [a];
    while (q.length) {
      const x = q.shift();
      if (x === b) return d[x];
      for (const n of REGIONS[x].links)
        if (d[n] == null) {
          d[n] = d[x] + 1;
          q.push(n);
        }
    }
    return 9;
  }
  canRide(id) {
    return !!MAPS[id]?.town && this.canEnter(id);
  }
  // (13/12) không vào bản đồ có cấp cao hơn cấp nhân vật (kể cả nơi đã từng đến, vd. sau chuyển sinh)
  canEnter(id) {
    const M = MAPS[id];
    return !M || id === 'tower' || this.player.level >= (M.level || 1);
  }
  async ride(id) {
    const P = this.player,
      here = MAPS[this.mapId].region;
    // dịch chuyển kiểu MU: đi được mọi thành đã đến, hoặc chưa đến mà đủ cấp; đứng đâu cũng đi được
    if (!MAPS[id].town) return;
    if (!this.canRide(id)) {
      this.say(`Cần cấp ${MAPS[id].level} mới đến được ${MAPS[id].name}`);
      return;
    }
    if (id === this.mapId) return;
    const cost = 15 * this.hops(here, id);
    if (P.order) P.order = null;
    if (P.gold < cost) {
      this.say(`Không đủ lộ phí (cần ${cost} lượng)`);
      return;
    }
    P.gold -= cost;
    this.ui.close();
    $('loading').hidden = false;
    const T = MAPS[id].town.at;
    await this.loadMap(id, { x: T[0] + 2, z: T[1] + 3 });
    $('loading').hidden = true;
    if (!P.visited.includes(id)) P.visited.push(id);
    this.say(`Đã cưỡi ngựa đến ${MAPS[id].name} (${cost} lượng)`);
    this.save();
  }
  // an enemy called up in a fight (a boss's minions): it comes straight at the hero
  async spawnEnemy(id, level, x, z) {
    if (!this.world.walk(x, z)) return;
    const W = this.world,
      e = await makeEnemy(this, id, level, { x, z });
    if (W !== this.world) return;
    this.scene.add(e.root);
    this.enemies.push(e);
    this.fx.smoke(x, z, 0.8);
    e.wake();
  }
  // a chest: the lid flies open, the things inside spill out
  openChest(c, quiet = false) {
    if (!c || c.opened) return;
    c.opened = true;
    c.lid.rotation.x = -1.9;
    this.ui.unlabel('c' + c.x + c.z);
    if (quiet) return;
    const gd = gemDrop({ chest: c.tier, level: c.level });
    if (gd) this.drop({ gem: gd }, c.x, c.z);
    for (const d of rollDrops(c.level, {
      chest: c.tier,
      find: this.player.t.find || 0,
      kind: kindOf(this.player.cls),
    }))
      this.drop(d, c.x, c.z);
    this.fx.ring(c.x, c.z, 1.5, 0xffd060, 0.6);
    this.daily.on('chest');
    this.say(c.tier === 2 ? 'Đã mở Rương thủ lĩnh!' : 'Đã mở rương báu');
  }
  // ---------------------------------------------------------------- the loop
  loop() {
    const clock = new THREE.Clock();
    const frame = () => {
      const dt = Math.min(0.05, clock.getDelta());
      this.time += dt;
      if (this.player && this.world && this.ready) this.update(dt);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(frame);
    };
    frame();
  }
  update(dt) {
    const P = this.player,
      W = this.world;
    this.inTown = !!W.inTown[Math.floor(P.p.z) * W.W + Math.floor(P.p.x)];
    if (this.holding && this.time - (this.holdT || 0) > 0.15 && !this.hoverE) {
      this.holdT = this.time;
      this.moveToMouse();
    }
    this.auto.update(dt);
    this.offline.update(dt);
    P.update(dt);
    P.ch.update(dt, this.time);
    this.respawnPacks();
    this.expireItems();
    this.autoGems();
    this.wakePacks();
    // chỉ vẽ và tính dáng nhân vật đang nằm trong khung hình (thịt da có xương không tự cắt theo camera được);
    // quái ngoài khung hình hoặc xa >22m thì chỉ cập nhật dáng mỗi 2 khung hình
    this.camera.updateMatrixWorld();
    this._pv.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._fr.setFromProjectionMatrix(this._pv);
    this._fn = (this._fn || 0) + 1;
    const onScreen = (a) => {
      this._sp.center.set(a.p.x, a.p.y + 1, a.p.z);
      this._sp.radius = 2.2 * (a.ch.shape?.height || 1) + 0.5;
      return this._fr.intersectsSphere(this._sp);
    };
    for (const e of this.enemies) {
      const d = Math.hypot(e.p.x - P.p.x, e.p.z - P.p.z),
        near = d < 48,
        see = near && onScreen(e);
      e.root.visible = see;
      e.near = near; // (treo máy chọn mục tiêu theo cái này, không theo root.visible)
      if (near || e.state === 'hunt') {
        e.update(dt);
        if (near) {
          const half = !see || d > 22;
          if (!half) e.ch.update(dt, this.time);
          else if ((this._fn + (e.ord || (e.ord = 1 + ((Math.random() * 2) | 0)))) % 2 === 0)
            e.ch.update(dt * 2, this.time);
        }
      }
    }
    if (this.pet) {
      this.pet.update(dt);
      this.pet.root.visible = onScreen(this.pet);
      if (this.pet.root.visible) this.pet.ch.update(dt, this.time);
    }
    for (const a of [...this.allies]) {
      a.update(dt);
      a.root.visible = onScreen(a);
      a.ch.update(dt, this.time);
    }
    for (const t of this.timers) t.t -= dt;
    const due = this.timers.filter((t) => t.t <= 0);
    this.timers = this.timers.filter((t) => t.t > 0);
    for (const t of due) t.fn();
    for (const n of this.npcs) {
      if (!n.ch) continue;
      n.ch.update(dt, this.time);
      const d = Math.hypot(n.p.x - P.p.x, n.p.z - P.p.z);
      if (d < 5) {
        const f = Math.atan2(P.p.x - n.p.x, P.p.z - n.p.z);
        let k = f - n.root.rotation.y;
        k = Math.atan2(Math.sin(k), Math.cos(k));
        n.root.rotation.y += k * Math.min(1, dt * 5);
      }
    }
    this.updateShots(dt);
    this.fx.update(dt);
    // gold underfoot is picked up by walking over it (có linh thú thì để linh thú nhặt)
    if (!this.pet)
      for (const it of [...this.items])
        if ((it.gold || it.mat || it.gem) && Math.hypot(it.x - P.p.x, it.z - P.p.z) < 1.1)
          this.pickUp(it);
    for (const ex of W.exits) {
      if (ex.spin) ex.spin.rotation.z += dt;
      if (
        Math.hypot(ex.x - P.p.x, ex.z - P.p.z) < 1.4 &&
        !this.exitLock &&
        (!this.auto.on || this.auto.travelTo === ex)
      )
        this.useExit(ex);
    }
    for (const c of W.chests)
      if (!c.opened && Math.hypot(c.x - P.p.x, c.z - P.p.z) < 1.7) this.openChest(c);
    if (this.torch.intensity) this.torch.position.set(P.p.x, 3.2, P.p.z);
    if (this.returnPortal && this.inTown) this.returnPortal.obj.rotation.y += dt;
    if (W.fire) W.fire.scale.y = 1 + Math.sin(this.time * 9) * 0.15;
    W.reveal(P.p.x, P.p.z, 13);
    this.camera.updateMatrixWorld();
    this.updateCamera(dt);
    this.updateHover();
    this.updateLabels();
    this.ui.refresh();
    this.ui.automap();
    this.ui.minimap();
    if (this.time - (this.lastJh || 0) > 15) {
      this.lastJh = this.time;
      this.jianghuTick();
    }
    if (this.time - (this.lastSave || 0) > 20) this.save();
  }
  updateCamera(dt) {
    const P = this.player;
    this.camT.lerp(P.p, 1 - Math.pow(0.0005, dt));
    const k = this.ui.open.L === 'look' ? 0.3 : this.zoom,
      sh = this.shakeT > 0 ? (Math.random() - 0.5) * this.shakeT * 0.6 : 0;
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.camera.position.set(this.camT.x + 9 * k + sh, 17 * k, this.camT.z + 13 * k + sh);
    this.camera.lookAt(this.camT.x, 0.6, this.camT.z);
    this.sun.position.set(P.p.x - 14, 30, P.p.z + 8);
    this.sun.target.position.copy(P.p);
  }
  shake(t) {
    this.shakeT = Math.max(this.shakeT, t);
  }
  // ---------------------------------------------------------------- projectiles
  shoot(o) {
    const dx = o.tx - o.x,
      dz = o.tz - o.z,
      l = Math.hypot(dx, dz) || 1,
      obj = this.fx.bolt(o.fx, o.color);
    const s = {
      ...o,
      x: o.x + (dx / l) * 0.5,
      z: o.z + (dz / l) * 0.5,
      vx: (dx / l) * o.speed,
      vz: (dz / l) * o.speed,
      left: o.range,
      hit: new Set(),
      obj,
    };
    obj.position.set(s.x, 1.2, s.z);
    obj.rotation.y = Math.atan2(dx, dz);
    this.scene.add(obj);
    this.shots.push(s);
  }
  updateShots(dt) {
    for (const s of this.shots) {
      const st = s.speed * dt;
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.left -= st;
      s.obj.position.set(s.x, 1.2, s.z);
      if (s.obj.userData.spin) s.obj.userData.spin.rotation.z += dt * 12;
      if (!this.world.walk(s.x, s.z)) {
        s.left = 0;
        this.fx.spark(s.x, 1.2, s.z, s.color);
        continue;
      }
      const targets =
        s.team === 'player'
          ? this.enemies.filter((e) => e.alive)
          : this.player.alive
            ? [this.player]
            : [];
      for (const t of targets) {
        if (s.hit.has(t) || Math.hypot(t.p.x - s.x, t.p.z - s.z) > s.radius + t.radius) continue;
        s.hit.add(t);
        const r = s.dmg();
        if (s.onHit) s.onHit(t, r);
        else t.hurt(r.d, s.from, { crit: r.crit, slow: s.slow });
        this.fx.spark(s.x, 1.2, s.z, s.color);
        if ((s.pierce || 0) < s.hit.size) {
          s.left = 0;
          break;
        }
      }
    }
    this.shots = this.shots.filter((s) => {
      if (s.left > 0) return true;
      this.scene.remove(s.obj);
      this.lib.release(s.obj);
      return false;
    });
  }
  // ---------------------------------------------------------------- input
  input() {
    const cv = $('view');
    cv.addEventListener('pointermove', (e) => {
      this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      this.mx = e.clientX;
      this.my = e.clientY;
    });
    cv.addEventListener('pointerdown', (e) => {
      if (!this.player || !this.player.alive) return;
      this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      this.mx = e.clientX;
      this.my = e.clientY;
      this.updateHover();
      if (e.button === 2) {
        this.castAtMouse(this.ui.selSkill);
        return;
      }
      const h = this.hoverE;
      if (this.auto.on) this.auto.stop('Đã chuyển sang điều khiển tay');
      if (h && h.npc) this.walkUse(h.p, () => this.useNpc(h), 2.2);
      else if (h && h.exit) this.walkUse(h, () => this.useExit(h.exit), 1);
      else if (h && h.portal) this.walkUse(h, () => this.usePortal(), 1.2);
      else if (h && h.chest) this.walkUse(h, () => this.openChest(h.chest), 1.6);
      else if (h) {
        this.player.order = { type: 'attack', e: h };
        this.player.path = null;
      } else {
        this.holding = true;
        this.moveToMouse();
      }
    });
    addEventListener('pointerup', () => {
      this.holding = false;
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener(
      'wheel',
      (e) => {
        this.zoom = Math.max(0.6, Math.min(1.5, this.zoom * (e.deltaY > 0 ? 1.08 : 0.93)));
      },
      { passive: true },
    );
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Tab') e.preventDefault();
      this.key(e.key.length === 1 ? e.key.toUpperCase() : e.key);
    });
  }
  key(k) {
    if (!this.player) return;
    if (KEYS.includes(k) && k.length === 1) this.castAtMouse(KEYS.indexOf(k));
    else if (k === 'K') this.ui.toggle('tree', 'R');
    else if (k === '1' || k === '2') this.usePotion(+k - 1);
    else if (k === 'I') this.ui.toggle('inv', 'L');
    else if (k === 'C') this.ui.toggle('char', 'R');
    else if (k === 'Tab') $('automap').hidden = !$('automap').hidden;
    else if (k === 'T') this.townPortal();
    else if (k === 'Z') this.auto.toggle();
    else if (k === 'O') this.ui.toggle('autoPane', 'R');
    else if (k === 'J' || k === 'M') this.ui.toggle('jianghu', 'R');
    else if (k === 'V') this.ui.toggle('look', 'L');
    else if (k === 'N') this.ui.toggle('dailyPane', 'R');
    else if (k === 'L' && this.cloud.enabled) this.ui.toggle('cloudPane', 'R');
    else if (k === 'Escape' || k === ' ') {
      this.ui.close();
      $('automap').hidden = true;
    }
  }
  mouseGround() {
    this.ray.setFromCamera(this.mouse, this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.ground, p) ? p : null;
  }
  moveToMouse() {
    const p = this.mouseGround();
    if (!p) return;
    const P = this.player;
    if (P.order && P.order.type === 'move') {
      P.order.x = p.x;
      P.order.z = p.z;
      P.order.dirty = true;
    } else {
      P.order = { type: 'move', x: p.x, z: p.z, dirty: true };
    }
  }
  walkUse(at, use, reach) {
    this.player.order = { type: 'use', at: { x: at.x, z: at.z }, use, reach };
    this.player.path = null;
  }
  castAtMouse(i) {
    const h =
      this.hoverE && !this.hoverE.npc && this.hoverE.alive ? this.hoverE.p : this.mouseGround();
    if (h) this.player.cast(i, h.x, h.z);
  }
  castAtNearest(i) {
    let best = null,
      bd = 14;
    for (const e of this.enemies)
      if (e.alive) {
        const d = Math.hypot(e.p.x - this.player.p.x, e.p.z - this.player.p.z);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
    const P = this.player,
      t = best ? best.p : { x: P.p.x + Math.sin(P.face) * 5, z: P.p.z + Math.cos(P.face) * 5 };
    P.cast(i, t.x, t.z);
  }
  // what is under the cursor: an enemy, a townsperson, a portal (by their place on screen)
  updateHover() {
    if (!this.player) return;
    let best = null,
      bd = 1e9;
    const v = new THREE.Vector3();
    const test = (x, y, z, rad, obj) => {
      v.set(x, y, z).project(this.camera);
      const sx = ((v.x + 1) / 2) * innerWidth,
        sy = ((1 - v.y) / 2) * innerHeight,
        d = Math.hypot(sx - this.mx, sy - this.my);
      if (d < rad && d < bd) {
        bd = d;
        best = obj;
      }
    };
    for (const e of this.enemies)
      if (e.alive && e.root.visible) {
        test(e.p.x, e.boss ? 2 : 1.1, e.p.z, e.boss ? 80 : 44, e);
        test(e.p.x, e.boss ? 3.2 : 1.7, e.p.z, e.boss ? 80 : 34, e);
      }
    for (const n of this.npcs) test(n.p.x, 1.2, n.p.z, 40, n);
    for (const ex of this.world.exits)
      test(ex.x, 1.6, ex.z, 60, { exit: ex, x: ex.x, z: ex.z, name: ex.name, npc: false });
    for (const c of this.world.chests)
      if (!c.opened) test(c.x, 0.5, c.z, 36, { chest: c, x: c.x, z: c.z, npc: false });
    if (this.returnPortal && this.inTown)
      test(this.returnPortal.x, 1.6, this.returnPortal.z, 60, {
        portal: true,
        x: this.returnPortal.x,
        z: this.returnPortal.z,
      });
    this.hoverE = best;
    $('view').classList.toggle('hot', !!(best && best.alive));
    if (best && (best.alive || best.npc)) this.hover(best);
    else if (!this.lockT || this.time > this.lockT) this.ui.target(null);
  }
  hover(e) {
    this.ui.target(e);
    this.lockT = this.time + 1.5;
  }
  // ---------------------------------------------------------------- labels and numbers over the world
  screen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight, v.z];
  }
  num(x, y, z, text, cls) {
    const [sx, sy, sz] = this.screen(x, y, z);
    if (sz < 1) this.ui.num(sx + (Math.random() - 0.5) * 20, sy, text, cls);
  }
  updateLabels() {
    const P = this.player;
    for (const it of this.items) {
      const d = this.ui.label(
        'i' + it.uid,
        it.gold
          ? `${it.gold} lượng`
          : it.mat
            ? `Huyền Thiết ×${it.mat}`
            : it.gem
              ? gemName(it.gem)
              : it.item.name,
        it.gold ? 'cg' : it.mat ? 'cmat' : it.gem ? 'cgem' : 'c' + it.item.rarity,
        // có linh thú và món đó hợp cài đặt: người chỉ đi lại gần, linh thú hút về; không thì tự nhặt như cũ
        () =>
          this.pet && this.auto.canTake(it)
            ? this.walkUse(it, () => {}, Math.max(2, this.pet.range() - 2))
            : this.walkUse(it, () => this.pickUp(it), 1.2),
      );
      const near = Math.hypot(it.x - P.p.x, it.z - P.p.z) < 22;
      d.hidden = !near;
      if (near) {
        const [sx, sy] = this.screen(it.x, 0.5, it.z);
        d.style.left = sx + 'px';
        d.style.top = sy + 'px';
      }
    }
    for (const n of this.npcs) {
      const d = this.ui.label('n' + n.def.id, n.name, 'npc');
      const [sx, sy] = this.screen(n.p.x, 2.3, n.p.z);
      d.style.left = sx + 'px';
      d.style.top = sy + 'px';
    }
    for (const c of this.world.chests)
      if (!c.opened) {
        const d = this.ui.label(
          'c' + c.x + c.z,
          c.tier === 2 ? 'Rương thủ lĩnh' : 'Rương báu',
          'c2',
        );
        const near = Math.hypot(c.x - P.p.x, c.z - P.p.z) < 18;
        d.hidden = !near;
        if (near) {
          const [sx, sy] = this.screen(c.x, 1.1, c.z);
          d.style.left = sx + 'px';
          d.style.top = sy + 'px';
        }
      }
    for (const ex of this.world.exits) {
      const d = this.ui.label('x' + ex.to, ex.name, 'portal npc');
      const [sx, sy] = this.screen(ex.x, 3.4, ex.z);
      d.style.left = sx + 'px';
      d.style.top = sy + 'px';
    }
    if (this.returnPortal) {
      const d = this.ui.label('rp', 'Về ' + this.returnPortal.zone, 'portal npc');
      d.hidden = !this.inTown;
      const [sx, sy] = this.screen(this.returnPortal.x, 3.4, this.returnPortal.z);
      d.style.left = sx + 'px';
      d.style.top = sy + 'px';
    }
  }
  say(t) {
    const m = $('msg');
    m.textContent = t;
    m.style.opacity = 1;
    clearTimeout(this.sayT);
    this.sayT = setTimeout(() => (m.style.opacity = 0), 2200);
  }
  // ---------------------------------------------------------------- drops and the inventory
  drop(d, x, z) {
    const a = Math.random() * 6.28,
      r = 0.4 + Math.random() * 1.4;
    x += Math.cos(a) * r;
    z += Math.sin(a) * r;
    if (!this.world.walk(x, z)) {
      x -= Math.cos(a) * r;
      z -= Math.sin(a) * r;
    }
    let obj;
    if (d.gold) {
      obj = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10),
        new THREE.MeshToonMaterial({ color: 0xe8c040 }),
      );
      obj.position.set(x, 0.05, z);
    } else if (d.gem) {
      // ngọc: viên tám mặt màu theo loại, có cột sáng thấp
      const gc = parseGem(d.gem)?.G.color ?? 0xffffff;
      obj = new THREE.Group();
      const gm = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14),
        new THREE.MeshToonMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.4 }),
      );
      gm.position.y = 0.18;
      obj.add(gm);
      const gb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.1, 1.6, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: gc,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      gb.position.y = 0.8;
      obj.add(gb);
      obj.position.set(x, 0, z);
    } else if (d.mat) {
      // Huyền Thiết: thỏi sắt xanh đen
      obj = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.1, 0.16),
        new THREE.MeshToonMaterial({ color: 0x5a7a9a }),
      );
      obj.position.set(x, 0.06, z);
    } else {
      const c = d.item.potion
        ? d.item.potion === 'hp'
          ? 0xd03020
          : d.item.potion === 'mp'
            ? 0x2040d0
            : 0xe8d090
        : d.item.pet
          ? 0xff70d0 // linh thú: cột sáng hồng, cao
          : [0xd8d4cc, 0x6c8cff, 0xf0d050, 0xc8963a, 0x40d070][d.item.rarity];
      obj = new THREE.Group();
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.12, 0.25),
        new THREE.MeshToonMaterial({ color: 0x7a5a3a }),
      );
      b.position.y = 0.06;
      obj.add(b);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.05,
          0.12,
          d.item.rarity >= 2 || d.item.pet ? 3 : 1.2,
          8,
          1,
          true,
        ),
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      beam.position.y = d.item.rarity >= 2 || d.item.pet ? 1.5 : 0.6;
      obj.add(beam);
      obj.position.set(x, 0, z);
    }
    this.scene.add(obj);
    this.items.push({ ...d, x, z, obj, uid: Math.random().toString(36).slice(2), t: this.time });
    if (d.item && d.item.rarity === 3) this.say('Bảo vật truyền thuyết: ' + d.item.name);
    else if (d.item && d.item.rarity === 4) this.say('Đồ bộ: ' + d.item.name);
  }
  pickUp(it) {
    const P = this.player;
    if (it.gold) {
      it.gold = Math.round(it.gold * (1 + Math.min(200, P.t.goldPct || 0) / 100)); // (Chiêu Tài)
      P.gold += it.gold;
      this.offline.earn('gold', it.gold);
      this.daily.on('gold', it.gold);
      this.num(it.x, 1, it.z, `+${it.gold} lượng`, 'gold');
    } else if (it.mat) {
      P.mat = (P.mat || 0) + it.mat;
      this.num(it.x, 1, it.z, `+${it.mat} Huyền Thiết`, 'gold');
    } else if (it.gem) {
      P.gems = P.gems || {};
      P.gems[it.gem] = (P.gems[it.gem] || 0) + 1;
      this.num(it.x, 1, it.z, `+ ${gemName(it.gem)}`, 'gold');
    } else if (it.item.potion === 'tp') P.tp += it.item.n ?? 1;
    else if (it.item.potion) {
      if (!this.addPotion(it.item.potion, it.item.n ?? 1)) return;
    } else {
      let i = P.inv.indexOf(null);
      // túi đầy mà nhặt linh thú: chỗ trống lấy từ món Trắng/Lam rẻ nhất (không khóa) bỏ xuống đất
      if (i < 0 && it.item.pet) {
        let j = -1;
        P.inv.forEach((x, k) => {
          if (
            x &&
            !x.potion &&
            !x.pet &&
            !x.lock &&
            x.rarity <= 1 &&
            (j < 0 || value(x) < value(P.inv[j]))
          )
            j = k;
        });
        if (j >= 0) {
          stripGems(P, P.inv[j]);
          this.drop({ item: P.inv[j] }, P.p.x, P.p.z);
          P.inv[j] = null;
          i = j;
        }
      }
      if (i < 0) {
        this.say('Hành trang đã đầy');
        return;
      }
      P.inv[i] = it.item;
      if (this.auto.set.autoEquip !== false) this.equipIfBetter(i);
    }
    this.scene.remove(it.obj);
    this.lib.release(it.obj);
    this.ui.unlabel('i' + it.uid);
    this.items = this.items.filter((x) => x !== it);
    this.ui.render();
  }
  // bình thuốc: nạp thắt lưng trước, dư thì gom vào 1 ô trong túi (không giới hạn số lượng)
  addPotion(kind, n = 1) {
    const P = this.player;
    while (n > 0 && this.beltAdd(kind)) n--;
    if (!n) return true;
    let st = P.inv.find((x) => x && x.potion === kind);
    if (!st) {
      const i = P.inv.indexOf(null);
      if (i < 0) {
        this.say('Hành trang đã đầy');
        return false;
      }
      st = P.inv[i] = potion(kind, 0);
    }
    st.n = (st.n ?? 1) + n;
    return true;
  }
  potionCount(kind) {
    const P = this.player;
    return (
      P.belt.reduce((s, b) => s + (b && b.kind === kind ? b.n : 0), 0) +
      P.inv.reduce((s, x) => s + (x && x.potion === kind ? (x.n ?? 1) : 0), 0)
    );
  }
  // thắt lưng hết thì tự lấy bình trong túi ra nạp
  refillBelt() {
    const P = this.player;
    let moved = false;
    for (let i = 0; i < P.inv.length; i++) {
      const st = P.inv[i];
      if (!st || !st.potion || st.potion === 'tp') continue;
      st.n = st.n ?? 1;
      while (st.n > 0 && this.beltAdd(st.potion)) {
        st.n--;
        moved = true;
      }
      if (st.n <= 0) P.inv[i] = null;
    }
    return moved;
  }
  beltAdd(kind) {
    const P = this.player;
    const s = P.belt.find((b) => b && b.kind === kind);
    if (!s) return false;
    s.n++;
    return true;
  }
  beltPotion(i) {
    const P = this.player,
      it = P.inv[i];
    if (it.potion === 'tp') {
      P.tp += it.n ?? 1;
      P.inv[i] = null;
      this.ui.render();
      return;
    }
    if (!this.refillBelt()) this.say('Thắt lưng đã đầy');
    this.ui.render();
  }
  usePotion(i) {
    const P = this.player,
      b = P.belt[i];
    if (!b || !b.n || !P.alive) return;
    b.n--;
    if (b.kind === 'hp') {
      const h = Math.round(P.maxLife * POTIONS.hp.heal);
      P.life = Math.min(P.maxLife, P.life + h);
      this.num(P.p.x, 2, P.p.z, '+' + h, 'heal');
    } else {
      P.mana = Math.min(P.maxMana, P.mana + P.maxMana * POTIONS.mp.mana);
    }
    this.fx.ring(P.p.x, P.p.z, 1.6, b.kind === 'hp' ? 0xff5040 : 0x4080ff, 0.5);
  }
  equip(i) {
    const P = this.player,
      it = P.inv[i];
    if (!it || it.potion) return;
    if (!canWield(P.cls, it)) {
      this.say(`Chỉ ${sectFor(it)} dùng được`);
      return;
    }
    const sl = slotFor(P, it);
    P.inv[i] = this.markOff(P.equip[sl]) || null;
    P.equip[sl] = it;
    this.redress();
  }
  unequip(s) {
    const P = this.player,
      i = P.inv.indexOf(null);
    if (i < 0) {
      this.say('Hành trang đã đầy');
      return;
    }
    P.inv[i] = this.markOff(P.equip[s]);
    P.equip[s] = null;
    this.redress();
  }
  // linh thú đi theo: dựng lại khi đổi con khác / tháo ra
  removePet() {
    if (!this.pet) return;
    this.scene.remove(this.pet.root);
    this.lib.release(this.pet.root);
    this.scene.remove(this.pet.ring);
    this.lib.release(this.pet.ring);
    this.pet = null;
  }
  async syncPet() {
    const it = this.player?.equip.pet || null;
    if ((this.pet && this.pet.it) === it) return;
    this.removePet();
    if (!it || !this.ready) return;
    const tok = (this.petTok = (this.petTok || 0) + 1),
      a = await makePetActor(this, it);
    // (đang dựng thì đổi con / đổi bản đồ: bỏ con cũ)
    if (tok !== this.petTok || this.player.equip.pet !== it || !this.ready) {
      this.lib.release(a.root);
      this.lib.release(a.ring);
      this.scene.remove(a.ring);
      return;
    }
    this.pet = a;
    this.scene.add(a.root);
  }
  async redress() {
    // (after the gear changes; "after" is the timer)
    this.player.recalc();
    this.syncPet();
    this.ui.render();
    await this.player.dress();
    this.save();
  }
  dropFromInv(i) {
    const P = this.player;
    const it = P.inv[i];
    P.inv[i] = null;
    stripGems(P, it);
    this.drop({ item: it }, P.p.x, P.p.z);
    this.ui.render();
  }
  sell(i, force = false) {
    const P = this.player,
      it = P.inv[i];
    if (!it) return;
    if (it.lock && !force) {
      this.say('Món này đã khóa 🔒');
      return;
    }
    P.gold += value(it);
    if (stripGems(P, it)) this.say('Ngọc trên món đồ đã về túi ngọc');
    P.inv[i] = null;
    this.ui.render();
  }
  buy(it, price, unique) {
    const P = this.player;
    if (P.gold < price) {
      this.say('Không đủ bạc');
      return;
    }
    let item = it;
    if (it.potion) {
      if (it.potion === 'tp') P.tp++;
      else if (!this.addPotion(it.potion, 1)) return;
      P.gold -= price;
      this.ui.render();
      return;
    }
    const i = P.inv.indexOf(null);
    if (i < 0) {
      this.say('Hành trang đã đầy');
      return;
    }
    P.inv[i] = item;
    P.gold -= price;
    if (unique) this.smithStock = this.smithStock.filter((x) => x !== it);
    if (it.pet) {
      this.petStock = (this.petStock || []).filter((x) => x !== it);
      if (this.auto.set.autoEquip !== false) this.equipIfBetter(i);
    }
    this.ui.render();
  }
  // 13/12: đồ đang mặc lúc chuyển sinh / kiếp tự khoá, để treo máy không bán nhầm khi cởi ra
  lockWorn(why) {
    let n = 0;
    for (const it of Object.values(this.player.equip))
      if (it && !it.potion && !it.lock) ((it.lock = true), (it.lockWhy = why), n++);
    return n;
  }
  // id món → số bộ đồ đã lưu chứa nó
  outfitIds() {
    const ids = new Map();
    (this.player.outfits || []).forEach((o, k) => {
      if (o) for (const v of Object.values(o)) if (v != null && !ids.has(v)) ids.set(v, k);
    });
    return ids;
  }
  // món vừa cởi ra: thuộc bộ đã lưu thì khoá
  markOff(it, ids = this.outfitIds()) {
    if (it && !it.potion && !it.lock && ids.has(it.id)) {
      it.lock = true;
      it.lockWhy = `Thuộc bộ đồ ${ids.get(it.id) + 1}`;
    }
    return it;
  }
  // món thuộc một bộ đồ đã lưu: khoá luôn (khoá chỉ có tác dụng khi món nằm trong túi/kho)
  lockOutfits() {
    const P = this.player,
      ids = this.outfitIds();
    let n = 0;
    for (const it of [...Object.values(P.equip), ...P.inv, ...P.stash])
      if (it && !it.lock && this.markOff(it, ids).lock) n++;
    return n;
  }
  rebirth() {
    const lk = this.lockWorn('Trang bị trước chuyển sinh');
    const r = doRebirth(this.player);
    if (r.err) return this.say(r.err);
    this.say(
      `Chuyển sinh lần ${r.n}! Trở về cấp 1, công lực tăng thêm` +
        (lk ? ` · đã khoá ${lk} món đang mặc` : ''),
    );
    this.fx.ring(this.player.p.x, this.player.p.z, 5, 0xffe080, 1);
    this.afterReset();
  }
  kiep() {
    const lk = this.lockWorn('Trang bị trước chuyển kiếp');
    const r = doKiep(this.player);
    if (r.err) return this.say(r.err);
    this.say(
      `Chuyển kiếp lần ${r.k}! Số lần chuyển sinh về 0, công lực tăng mạnh` +
        (lk ? ` · đã khoá ${lk} món đang mặc` : ''),
    );
    this.fx.ring(this.player.p.x, this.player.p.z, 6, 0xff80ff, 1.2);
    this.afterReset();
  }
  // sau chuyển sinh / chuyển kiếp (về cấp 1): đang ở bản đồ cấp cao thì đưa về thành đầu
  async afterReset() {
    const P = this.player;
    this.ui.buildSkills();
    this.ui.render();
    this.ui.refresh();
    if (!this.canEnter(this.mapId) && !this.travelling) {
      this.travelling = true;
      try {
        P.order = null;
        this.returnPortal = null;
        this.ui.close();
        $('loading').hidden = false;
        const T = MAPS[FIRST_MAP].town.at;
        await this.loadMap(FIRST_MAP, { x: T[0] + 2, z: T[1] + 3 });
        this.say(`Về ${MAPS[FIRST_MAP].name} để luyện lại từ cấp 1`);
      } finally {
        $('loading').hidden = true;
        this.travelling = false;
      }
    }
    this.save();
  }
  // treo máy tự chuyển sinh: chuyển xong tự cộng điểm, về thành đầu (Hoàng Mạc Cổ Đạo) rồi treo tiếp từ đó
  async autoRebirth() {
    const P = this.player;
    if (this.travelling) return;
    this.travelling = true;
    try {
      const kp = canKiep(P).ok;
      if (!(kp ? canKiep(P) : canRebirth(P)).ok) return;
      this.lockWorn(kp ? 'Trang bị trước chuyển kiếp' : 'Trang bị trước chuyển sinh');
      const r = kp ? doKiep(P) : doRebirth(P);
      if (r.err) return;
      autoAlloc(P, P.points);
      P.points = 0;
      P.recalc();
      P.life = P.maxLife;
      P.mana = P.maxMana;
      P.order = null;
      this.returnPortal = null;
      this.ui.close();
      $('loading').hidden = false;
      const T = MAPS[FIRST_MAP].town.at;
      await this.loadMap(FIRST_MAP, { x: T[0] + 2, z: T[1] + 3 });
      $('loading').hidden = true;
      this.say(
        `${kp ? `Tự chuyển kiếp lần ${r.k}` : `Tự chuyển sinh lần ${r.n}`}! Về cấp 1 ở ${MAPS[FIRST_MAP].name}, treo máy tiếp`,
      );
      this.ui.buildSkills();
      this.fx.ring(P.p.x, P.p.z, 5, 0xffe080, 1);
      this.auto.state = 'field';
      this.auto.anchor = null;
      this.auto.arrive();
      this.ui.render();
      this.ui.refresh();
      this.save();
    } finally {
      this.travelling = false;
    }
  }
  // treo máy tự lên bản đồ cao hơn: dịch chuyển thẳng tới bản đồ `id` (thành hay hầm đều được,
  // không chạy bộ qua cổng), trả lộ phí như cưỡi ngựa, rồi treo máy tiếp ngay tại đó
  async autoClimb(id) {
    const P = this.player,
      M = MAPS[id];
    if (this.travelling || !M || !this.canEnter(id) || id === this.mapId) return;
    const from = MAPS[this.mapId].name,
      cost = 15 * this.hops(MAPS[this.mapId].region, M.region);
    if (P.gold < cost) return;
    this.travelling = true;
    try {
      P.gold -= cost;
      P.order = null;
      this.auto.state = 'field';
      this.ui.close();
      $('loading').hidden = false;
      // thành: đứng cạnh trạm; hầm/mộ: ở cửa vào (loadMap tự chọn)
      await this.loadMap(id, M.town ? { x: M.town.at[0] + 2, z: M.town.at[1] + 3 } : null);
    } finally {
      $('loading').hidden = true;
      this.travelling = false;
    }
    this.say(
      `Treo máy: đủ cấp, dịch chuyển từ ${from} tới ${M.name} (cấp ${M.level}, ${cost} lượng)`,
    );
    this.save();
  }
  // cường hóa tất cả 10 ô lên +target (ô thấp nhất trước)
  forgeAll(target, keep = 0, quiet = false) {
    const P = this.player,
      r = doForgeAll(P, target, keep);
    if (!r.tries) {
      if (!quiet) this.say('Không cường hóa được: đã đạt mức hoặc thiếu Huyền Thiết / bạc');
      return r;
    }
    this.daily.on('forge', r.tries);
    this.say(
      `Cường hóa ${r.tries} lần (${r.ok} thành công, ${r.fail} thất bại): tốn ${r.mat} Huyền Thiết, ${r.gold} lượng`,
    );
    this.fx.ring(P.p.x, P.p.z, 2.5, 0xffd060, 0.6);
    this.redress();
    this.ui.render();
    return r;
  }
  forge(slot) {
    const r = doForge(this.player, slot);
    if (r.err) return this.say(r.err);
    this.daily.on('forge');
    if (r.ok) {
      this.say(`Cường hóa thành công! +${r.to}`);
      this.fx.ring(this.player.p.x, this.player.p.z, 2.5, 0xffd060, 0.6);
    } else
      this.say(r.to < r.from ? `Thất bại… tụt xuống +${r.to}` : `Thất bại… vẫn giữ +${r.from}`);
    this.redress();
  }
  // ---------------------------------------------------------------- khảm ngọc
  // khảm / tháo / ghép ngọc chỉ làm được khi đứng cạnh Thợ rèn (cả bằng tay lẫn tự động)
  atSmith() {
    const P = this.player,
      sm = this.npcs.find((n) => n.role === 'smith');
    return !!(P && sm && Math.hypot(sm.p.x - P.p.x, sm.p.z - P.p.z) < 5);
  }
  needSmith() {
    if (this.atSmith()) return false;
    this.say('Chỉ khảm và ghép ngọc được ở Thợ rèn');
    return true;
  }
  socketGem(slot, i, id) {
    if (this.needSmith()) return;
    const r = doSocket(this.player, slot, i, id);
    if (r.err) return this.say(r.err);
    this.gemSig = this.gemSigOf(); // (khảm tay: tự khảm để yên tới lần nhặt ngọc / thay đồ sau)
    this.say(`Đã khảm ${gemName(id)}` + (r.old ? ` (tháo ${gemName(r.old)} về túi)` : ''));
    this.fx.ring(this.player.p.x, this.player.p.z, 2, parseGem(id).G.color, 0.5);
    this.redress();
  }
  unsocketGem(slot, i) {
    if (this.needSmith()) return;
    const r = doUnsocket(this.player, slot, i);
    if (r.err) return this.say(r.err);
    this.gemSig = this.gemSigOf(); // (khảm tay: tự khảm để yên tới lần nhặt ngọc / thay đồ sau)
    this.say(`Đã tháo ${gemName(r.id)} về túi ngọc`);
    this.redress();
  }
  mergeGem(id) {
    if (this.needSmith()) return;
    const r = doMerge(this.player, id);
    if (r.err) return this.say(r.err);
    this.say(`Ghép thành ${gemName(r.to)} (−${r.gold} lượng)`);
    this.fx.ring(this.player.p.x, this.player.p.z, 2, parseGem(r.to).G.color, 0.6);
    this.ui.render();
    this.save();
  }
  mergeAllGems(keep = 0, quiet = false) {
    if (this.needSmith()) return { n: 0, gold: 0 };
    const r = doMergeAll(this.player, keep);
    if (!quiet || r.n)
      this.say(
        r.n ? `Ghép ${r.n} lần, tốn ${r.gold} lượng` : 'Không có ngọc nào đủ 3 viên để ghép',
      );
    this.ui.render();
    this.save();
    return r;
  }
  // tự ghép / tự khảm ngọc (theo cài đặt): khi đứng ở Thợ rèn, mỗi 2 giây xem túi ngọc / đồ đang mặc có đổi không
  autoGems() {
    if ((this.gemT = (this.gemT || 0) - 1) > 0) return;
    this.gemT = 120;
    const P = this.player,
      S = this.auto.set;
    if (!P || this.travelling || (S.autoMergeGem === false && S.autoGem === false)) return;
    if (!this.atSmith()) return; // (tự ghép / tự khảm chỉ chạy khi đứng ở Thợ rèn)
    const sig = this.gemSigOf();
    if (sig === this.gemSig) return;
    let msg = [];
    if (S.autoMergeGem !== false) {
      const r = doMergeAll(P, 2000 + P.level * 20);
      if (r.n) msg.push(`tự ghép ${r.n} lần (−${r.gold} lượng)`);
    }
    if (
      S.autoGem !== false &&
      (Object.keys(P.gems || {}).length || P.inv.some((x) => x && x.holes?.some(Boolean)))
    ) {
      if (this.gemBest(true).changed) msg.push('tự khảm lại ngọc');
    }
    if (msg.length) {
      this.say('Ngọc: ' + msg.join(', '));
      this.ui.render();
      this.save();
    }
    this.gemSig = this.gemSigDone = this.gemSigOf();
  }
  // có việc ngọc cần làm ở Thợ rèn không (túi có ngọc / đủ 3 viên để ghép), theo cài đặt tự ghép / tự khảm
  gemWork() {
    const P = this.player,
      S = this.auto.set;
    if (this.gemSigOf() === this.gemSigDone) return false;
    const has = Object.values(P.gems || {}).some((n) => n > 0),
      merge = Object.values(P.gems || {}).some((n) => n >= 3);
    return (S.autoGem !== false && has) || (S.autoMergeGem !== false && merge);
  }
  gemSigOf() {
    const P = this.player;
    return JSON.stringify([
      P.gems,
      Object.values(P.equip).map((x) => x && [x.id, x.holes]),
      P.inv.map((x) => x && x.holes && x.holes.some(Boolean)),
      P.level,
    ]);
  }
  gemBest(quiet = false) {
    if (!this.atSmith()) return quiet ? { changed: false } : (this.needSmith(), { changed: false });
    const P = this.player,
      life = P.life,
      mana = P.mana,
      r = bestFit(P, () => (P.recalc(), score(P)));
    P.life = Math.min(life, P.maxLife);
    P.mana = Math.min(mana, P.maxMana);
    if (!quiet) this.say(r.changed ? 'Đã khảm lại ngọc tốt nhất' : 'Ngọc đang khảm đã tốt nhất');
    this.redress();
    return r;
  }
  addStat(k, n = 1) {
    const P = this.player;
    n = Math.min(n, P.points);
    if (n <= 0) return;
    P.points -= n;
    P.alloc[k] = (P.alloc[k] || 0) + n;
    P.recalc();
    this.ui.render();
  }
  // cộng hết điểm theo kiểu đề xuất của phái
  addAllStats() {
    const P = this.player;
    if (!P.points) return;
    autoAlloc(P, P.points);
    P.points = 0;
    P.recalc();
    this.ui.render();
    this.save();
  }
  respecCost() {
    const P = this.player;
    return P.freeRespec ? 0 : 200 + P.level * P.level * 5;
  }
  respec() {
    const P = this.player,
      c = this.respecCost();
    if (P.gold < c) return this.say(`Cần ${c} lượng để tẩy điểm`);
    P.gold -= c;
    P.freeRespec = false;
    for (const k of Object.keys(P.alloc)) {
      P.points += P.alloc[k];
      P.alloc[k] = 0;
    }
    P.recalc();
    this.say('Đã tẩy điểm tiềm năng, cộng lại nhé');
    this.ui.render();
    this.save();
  }
  // tự mặc đồ mạnh hơn: món vừa vào túi ô i, mặc vào nếu lực chiến tăng (đồ cũ về túi)
  equipIfBetter(i) {
    const P = this.player,
      it = P.inv[i];
    if (!it || it.potion || !it.slot || !canWield(P.cls, it)) return false;
    if (it.pet) {
      const cur = P.equip.pet;
      if (cur && (cur.rarity > it.rarity || (cur.rarity === it.rarity && cur.level >= it.level)))
        return false;
      P.inv[i] = cur || null;
      P.equip.pet = it;
      this.say(`Linh thú mới: ${it.name}`);
      this.redress();
      return true;
    }
    // ưu tiên đồ bộ: nhặt được món bộ thì xét cả cụm
    if (it.set && this.auto.set.preferSet) {
      const before = P.inv.filter(Boolean).length;
      this.equipBest(true);
      return P.inv.filter(Boolean).length !== before || !P.inv[i];
    }
    const sl = slotFor(P, it),
      old = P.equip[sl],
      base = score(P);
    P.equip[sl] = it;
    P.recalc();
    const v = score(P);
    if (old && v <= base * 1.001) {
      P.equip[sl] = old;
      P.recalc();
      return false;
    }
    P.inv[i] = this.markOff(old) || null;
    this.say(`Đã tự mặc ${it.name}`);
    this.redress();
    return true;
  }
  // mặc đồ tốt nhất (13/12: phối cả bộ một lần, tính hiệu ứng bộ, không lựa từng món nữa)
  // ở trong thành thì lấy cả đồ trong kho
  equipBest(quiet = false, force = null) {
    const P = this.player,
      useStash = this.inTown,
      pool = [
        ...OUTFIT_SLOTS.map((s) => P.equip[s]),
        ...P.inv,
        ...(useStash ? P.stash : []),
      ].filter(Boolean),
      before = score(P);
    let n = 0;
    // linh thú: ô trống thì đeo con tốt nhất trong túi
    if (!P.equip.pet) {
      const pi = P.inv.findIndex((it) => it && it.pet);
      if (pi >= 0) ((P.equip.pet = P.inv[pi]), (P.inv[pi] = null), n++);
    }
    const r = bestOutfit(P, pool, score, force);
    n += this.wearOutfit(r.eq);
    P.recalc();
    const after = score(P);
    if (!quiet || n) {
      const sets = Object.entries(r.sets || {})
        .filter(([, c]) => c >= 2)
        .map(([id, c]) => `${SETS[id].name} ${c} món`)
        .join(', ');
      this.say(
        n
          ? `Đã thay ${n} món: lực chiến ${before} → ${after}${sets ? ' · bộ: ' + sets : ''}`
          : 'Đang mặc đồ tốt nhất rồi',
      );
    }
    if (n || !quiet) this.redress();
    return n;
  }
  // mặc theo map ô → món; món lấy từ hành trang / kho, đồ cởi ra vào hành trang (đầy thì cất kho nếu ở thành)
  wearOutfit(eq) {
    const P = this.player,
      want = new Set(Object.values(eq).filter(Boolean));
    let n = 0;
    const off = [];
    for (const s of OUTFIT_SLOTS) {
      const cur = P.equip[s] || null,
        nw = eq[s] || null;
      if (cur === nw) continue;
      if (cur && !want.has(cur)) off.push(cur);
      P.equip[s] = null;
    }
    // lấy món mới ra khỏi túi/kho
    for (const s of OUTFIT_SLOTS) {
      const nw = eq[s];
      if (!nw || P.equip[s] === nw) continue;
      let i = P.inv.indexOf(nw);
      if (i >= 0) P.inv[i] = null;
      else if ((i = P.stash.indexOf(nw)) >= 0) P.stash[i] = null;
      P.equip[s] = nw;
      n++;
    }
    // đồ cởi ra (món thuộc bộ đã lưu thì tự khoá)
    const ids = this.outfitIds();
    for (const it of off) {
      this.markOff(it, ids);
      let i = P.inv.indexOf(null);
      if (i >= 0) P.inv[i] = it;
      else if ((i = P.stash.indexOf(null)) >= 0 && this.inTown) P.stash[i] = it;
      else {
        // hết chỗ: vứt món rẻ nhất không khoá trong túi để nhường chỗ; không có thì mới rơi xuống đất
        let j = -1;
        P.inv.forEach((x, k) => {
          if (x && !x.potion && !x.lock && !x.pet && (j < 0 || value(x) < value(P.inv[j]))) j = k;
        });
        const out = it.lock && j >= 0 ? P.inv[j] : it;
        if (out !== it) P.inv[j] = it;
        stripGems(P, out);
        this.drop({ item: out }, P.p.x, P.p.z);
        if (it.lock && out === it)
          this.say(`Hành trang đầy, ${it.name} rơi xuống đất, nhặt lại nhé`);
      }
    }
    return n;
  }
  // 3 bộ đồ lưu sẵn: nhớ id món của từng ô
  saveOutfit(k) {
    const P = this.player;
    P.outfits = P.outfits || [null, null, null];
    P.outfits[k] = Object.fromEntries(OUTFIT_SLOTS.map((s) => [s, P.equip[s]?.id ?? null]));
    const lk = this.lockOutfits();
    this.say(`Đã lưu bộ đồ ${k + 1}` + (lk ? ` · khoá ${lk} món trong bộ` : ''));
    this.ui.render();
    this.save();
  }
  loadOutfit(k) {
    const P = this.player,
      o = P.outfits?.[k];
    if (!o) return this.say('Chưa lưu bộ này');
    const all = [...OUTFIT_SLOTS.map((s) => P.equip[s]), ...P.inv, ...P.stash].filter(Boolean),
      eq = {};
    let miss = 0;
    for (const s of OUTFIT_SLOTS) {
      if (o[s] == null) continue;
      const it = all.find((x) => x.id === o[s]);
      if (it) eq[s] = it;
      else ((eq[s] = P.equip[s] || null), miss++);
    }
    // món nằm trong kho mà đang ở ngoài thành: không lấy được
    for (const s of OUTFIT_SLOTS)
      if (eq[s] && P.stash.includes(eq[s]) && !this.inTown) ((eq[s] = P.equip[s] || null), miss++);
    const n = this.wearOutfit(eq);
    this.say(
      `Đã mặc bộ đồ ${k + 1} (${n} món)` +
        (miss ? ` · thiếu ${miss} món (đã bán hoặc đang trong kho)` : ''),
    );
    this.redress();
  }

  // ưu tiên đồ bộ: thử mặc cả cụm món cùng bộ trong túi một lượt (từng món lẻ chưa đủ 2 món nên không được cộng)
  trySets() {
    const P = this.player,
      ok = (it) => it && !it.potion && it.set && canWield(P.cls, it); // (4b: mặc được mọi cấp, chỉ bị áp chế)
    let n = 0;
    const ids = new Set(P.inv.filter(ok).map((it) => it.set));
    for (const id of ids) {
      const base = score(P),
        moves = [],
        used = new Set(
          Object.values(P.equip)
            .filter((e) => e && e.set === id)
            .map(pieceOf),
        );
      // mỗi món chưa có trong bộ đang mặc: đặt vào ô đang không phải đồ bộ này
      P.inv.forEach((it, i) => {
        if (!ok(it) || it.set !== id || used.has(pieceOf(it))) return;
        const s = slotsOf(it).find((s) => !(P.equip[s] && P.equip[s].set === id));
        if (!s) return;
        used.add(pieceOf(it));
        moves.push([i, s, P.equip[s]]);
        P.equip[s] = it;
      });
      if (!moves.length) continue;
      P.recalc();
      if (score(P) > base) {
        for (const [i, , old] of moves) P.inv[i] = this.markOff(old) || null;
        n += moves.length;
      } else for (const [, s, old] of moves.reverse()) P.equip[s] = old;
      P.recalc();
    }
    return n;
  }
  toggleLock(i) {
    const it = this.player.inv[i];
    if (!it || it.potion) return;
    it.lock = !it.lock;
    delete it.lockWhy;
    this.ui.render();
  }
  // xếp túi: thuốc trước, rồi binh khí → giáp…, độ hiếm cao trước
  sortInv() {
    const P = this.player,
      ORD = ['weapon', 'head', 'body', 'acc', 'arms', 'legs', 'feet', 'amulet', 'ring'];
    const items = P.inv.filter(Boolean);
    items.sort((a, b) => {
      if (a.potion || b.potion) return (b.potion ? 1 : 0) - (a.potion ? 1 : 0);
      return (
        ORD.indexOf(a.slot) - ORD.indexOf(b.slot) ||
        b.rarity - a.rarity ||
        (b.level || 0) - (a.level || 0)
      );
    });
    P.inv = items.concat(Array(P.inv.length - items.length).fill(null));
    this.ui.render();
  }
  addSkill(id) {
    const P = this.player,
      S = skillDef(P.cls, id);
    if (!P.spoints || !S || P.level < S.req || (P.skills[id] || 0) >= maxLv(S)) return;
    if (pathLocked(P.cls, P.route, id)) return this.say('Chiêu thuộc lộ tuyến khác');
    const pre = prereq(P.cls, id, P.route);
    if (pre && !P.skills[pre]) return;
    P.spoints--;
    P.skills[id] = (P.skills[id] || 0) + 1;
    if (P.skills[id] === 1 && S.type !== 'passive') {
      const i = P.bar.indexOf(null);
      if (i >= 0) P.bar[i] = id;
    } // a new active skill goes on the bar if there is room
    P.recalc();
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  // chọn lộ tuyến (từ cấp PATH_LVL): điểm đã cộng vào chiêu của lộ kia được trả lại
  choosePath(k, quiet = false) {
    const P = this.player,
      L = PATHS[P.cls];
    if (!L || !L[k] || P.route != null || P.level < PATH_LVL) return;
    P.route = k;
    let back = 0;
    for (const id of Object.keys(P.skills))
      if (pathLocked(P.cls, k, id)) {
        back += P.skills[id];
        delete P.skills[id];
        if (P.vars) delete P.vars[id];
        P.bar = P.bar.map((b) => (b === id ? null : b));
        if (P.main === id) P.main = null;
      }
    P.spoints += back;
    P.recalc();
    if (!quiet)
      this.say(`Theo lộ tuyến ${L[k].name}` + (back ? ` · trả lại ${back} điểm võ học` : ''));
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  // tẩy điểm võ học: trả lại mọi điểm, bỏ lộ tuyến (chọn lại). Lần đầu miễn phí, sau đó tốn bạc
  respecCost() {
    const P = this.player;
    return P.respecs ? 2000 * P.level : 0;
  }
  respec() {
    const P = this.player,
      cost = this.respecCost();
    if (P.gold < cost) return this.say(`Cần ${cost} lượng bạc`);
    P.gold -= cost;
    P.respecs = (P.respecs || 0) + 1;
    const back = Object.values(P.skills).reduce((s, v) => s + v, 0);
    P.spoints += back;
    P.skills = {};
    P.vars = {};
    P.bar = P.bar.map(() => null);
    P.main = null;
    P.route = null;
    P.recalc();
    this.say(`Đã tẩy ${back} điểm võ học${cost ? ` (${cost} lượng)` : ''}`);
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  // biến chiêu: chọn kiểu v (0/1) cho chiêu id, bấm lại kiểu đang chọn thì bỏ
  setVar(id, v) {
    const P = this.player;
    P.vars = P.vars || {};
    if (P.vars[id] === v) delete P.vars[id];
    else P.vars[id] = v;
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  // chọn chiêu chủ lực (tự đánh lặp lại thay đòn tay)
  setMain(id) {
    const P = this.player;
    P.main = P.main === id ? null : id;
    const S = P.mainSkill();
    this.say(S ? `Chiêu chủ lực: ${S.name}` : 'Chưa có chiêu chủ lực');
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  bindSkill(i, id) {
    const P = this.player,
      j = P.bar.indexOf(id);
    if (j >= 0) P.bar[j] = P.bar[i];
    P.bar[i] = id;
    this.ui.buildSkills();
    this.ui.render();
    this.save();
  }
  // ---------------------------------------------------------------- people, portals, exits
  useNpc(n) {
    if (n.role === 'shop' || n.role === 'smith') this.ui.shop(n);
    else if (n.role === 'stash') this.ui.stash();
    else if (n.role === 'travel') {
      this.ui.jhTab = 'map';
      this.ui.open.R = 'jianghu';
      this.ui.render();
    } else this.ui.talk(n);
  }
  // the storehouse: an item from the pack into it, or back
  toStash(i) {
    const P = this.player,
      j = P.stash.indexOf(null);
    if (j < 0) {
      this.say('Kho đã đầy');
      return false;
    }
    const it = P.inv[i],
      same = it.potion && P.stash.find((x) => x && x.potion === it.potion);
    if (same) same.n = (same.n ?? 1) + (it.n ?? 1);
    else P.stash[j] = it;
    P.inv[i] = null;
    this.ui.render();
    return true;
  }
  // lấy hết đồ trong kho ra hành trang (tới khi đầy); trả số món đã lấy
  takeAllStash() {
    const P = this.player;
    let n = 0;
    for (let j = 0; j < P.stash.length; j++) {
      const it = P.stash[j];
      if (!it) continue;
      if (!it.potion && P.inv.indexOf(null) < 0) break;
      const before = P.stash[j];
      this.fromStash(j, true);
      if (P.stash[j] !== before) n++;
    }
    this.ui.render();
    if (n) this.say(`Lấy ra ${n} món`);
    if (P.stash.some(Boolean) && P.inv.indexOf(null) < 0) this.say('Hành trang đã đầy');
    return n;
  }
  // bán mọi linh thú trong hành trang (trừ món khóa 🔒); trả {n, gold}
  sellPets() {
    const P = this.player,
      g0 = P.gold;
    let n = 0;
    P.inv.forEach((it, i) => {
      if (it && it.pet && !it.lock) {
        this.sell(i);
        n++;
      }
    });
    if (n) this.say(`Đã bán ${n} linh thú, được ${P.gold - g0} lượng`);
    else this.say('Không có linh thú nào để bán (món khóa 🔒 được giữ lại)');
    return { n, gold: P.gold - g0 };
  }
  fromStash(j, quiet = false) {
    const P = this.player,
      it = P.stash[j];
    if (it && it.potion) {
      if (it.potion === 'tp') P.tp += it.n ?? 1;
      else {
        const st = P.inv.find((x) => x && x.potion === it.potion);
        if (st) st.n = (st.n ?? 1) + (it.n ?? 1);
        else if (!this.addPotion(it.potion, it.n ?? 1)) return;
      }
      P.stash[j] = null;
      this.ui.render();
      return;
    }
    const i = P.inv.indexOf(null);
    if (i < 0) {
      if (!quiet) this.say('Hành trang đã đầy');
      return;
    }
    P.inv[i] = P.stash[j];
    P.stash[j] = null;
    if (!quiet) this.ui.render();
  }
  stashRare() {
    const P = this.player;
    let n = 0;
    P.inv.forEach((it, i) => {
      if (it && !it.potion && it.rarity >= 2 && this.toStash(i)) n++;
    });
    return n;
  }
  async townPortal() {
    const P = this.player;
    if (this.inTown) {
      this.say('Đang ở trong thành rồi');
      return;
    }
    if (P.tp <= 0) {
      this.say('Không có Hồi Thành Phù');
      return;
    }
    P.tp--;
    const zone = (
      this.world.zones.find((z) => Math.hypot(z.at[0] - P.p.x, z.at[1] - P.p.z) < z.radius + 8) || {
        name: this.world.def.name,
      }
    ).name;
    this.fx.ring(P.p.x, P.p.z, 2, 0x6ab0ff, 0.8);
    const back = { map: this.mapId, x: P.p.x, z: P.p.z };
    if (!this.world.def.town) {
      $('loading').hidden = false;
      await this.loadMap(this.world.def.home);
      $('loading').hidden = true;
    }
    const T = this.world.def.town.at;
    if (this.returnPortal) this.scene.remove(this.returnPortal.obj);
    const obj = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.1, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x6ab0ff }),
    );
    obj.position.set(T[0] + 5, 1.4, T[1] - 2);
    this.scene.add(obj);
    this.returnPortal = { x: T[0] + 5, z: T[1] - 2, back, zone, obj };
    P.p.set(T[0] + 3, 0, T[1] - 1);
    P.order = null;
    P.path = null;
    this.camT.copy(P.p);
    this.inTown = true;
    this.say('Về ' + (this.world.def.town.sign || 'Long Môn Khách Điếm'));
  }
  async usePortal() {
    const R = this.returnPortal;
    if (!R) return;
    const P = this.player;
    this.scene.remove(R.obj);
    this.ui.unlabel('rp');
    this.returnPortal = null;
    if (R.back.map && R.back.map !== this.mapId) {
      $('loading').hidden = false;
      await this.loadMap(R.back.map, { x: R.back.x, z: R.back.z });
      $('loading').hidden = true;
      return;
    }
    P.p.set(R.back.x, 0, R.back.z);
    P.order = null;
    P.path = null;
    this.camT.copy(P.p);
  }
  async useExit(ex) {
    if (this.exitLock || this.travelling) return;
    this.exitLock = true;
    setTimeout(() => (this.exitLock = false), 2500);
    if (ex.floor) return this.enterTower(ex.floor);
    if (MAPS[ex.to] && !this.canEnter(ex.to)) {
      this.say(`Cần cấp ${MAPS[ex.to].level} mới vào được ${MAPS[ex.to].name}`);
      const P = this.player;
      P.order = null;
      P.path = null;
      P.p.x += Math.sign(P.p.x - ex.x || 1) * 2.5;
      P.p.z += Math.sign(P.p.z - ex.z || 1) * 2.5;
      return;
    }
    if (!MAPS[ex.to]) {
      this.say('Đường phía trước chưa mở (bản đồ tiếp theo)');
      const P = this.player;
      P.p.x -= 2.5;
      P.order = null;
      return;
    }
    this.travelling = true;
    $('loading').hidden = false;
    try {
      await this.loadMap(ex.to);
    } finally {
      this.travelling = false;
      $('loading').hidden = true;
    }
    this.save();
  }
  bossDown(e) {
    this.say(`${e.name} đã gục ngã!`);
    this.shake(1);
    const D = this.world.def;
    if (D.tower && e.pack && e.pack.boss && !this.world.exits.some((x) => x.floor)) {
      // hạ Thủ Tháp: mở cổng lên tầng trên, thưởng lần đầu vượt tầng
      const f = D.tower,
        P = this.player,
        b = this.world.bossAt,
        a = Math.random() * 6.28;
      let x = b.x + Math.cos(a) * 3,
        z = b.z + Math.sin(a) * 3;
      if (!this.world.walk(x, z)) ((x = b.x), (z = b.z));
      this.world.addExit({ at: [x, z], to: 'tower', floor: f + 1, name: `Lên tầng ${f + 1}` });
      if (f > (P.towerBest || 0)) {
        P.towerBest = f;
        const gold = 200 + f * 120;
        P.gold += gold;
        this.news(`Vượt tầng ${f} Thông Thiên Tháp lần đầu: thưởng ${gold} lượng`);
        this.renown(10 + f * 3, null);
      }
      this.say(`Cổng lên tầng ${f + 1} đã mở`);
    }
    this.save();
  }
  // Thông Thiên Tháp: vào tầng f (từ ngoài hoặc từ tầng dưới); ra khỏi tháp về thành đã vào
  async enterTower(f) {
    const P = this.player;
    if (P.level < TOWER_MIN) return this.say(`Cần cấp ${TOWER_MIN} để vào Thông Thiên Tháp`);
    if (f > (P.towerBest || 0) + 1) return this.say('Chưa vượt tới tầng đó');
    if (this.travelling) return;
    if (this.mapId !== 'tower') {
      const r = MAPS[this.mapId].region;
      this.towerHome = MAPS[r] && MAPS[r].town ? r : FIRST_MAP;
    }
    this.towerFloor = f;
    MAPS.tower = towerDef(f, this.towerHome || FIRST_MAP);
    this.ui.close?.();
    if (P.order) P.order = null;
    this.travelling = true;
    $('loading').hidden = false;
    try {
      await this.loadMap('tower');
    } finally {
      this.travelling = false;
      $('loading').hidden = true;
    }
    this.news(`Vào Thông Thiên Tháp tầng ${f} (quái cấp ${towerLevel(f)})`);
    this.save();
  }
  after(t, fn) {
    this.timers.push({ t, fn });
  }
  // a summoning skill: its creatures by the hero (calling again replaces the last lot)
  async summon(S, lvl, tx, tz) {
    const P = this.player,
      n = Math.max(
        1,
        Math.floor(
          S.count[0] + S.count[1] * (lvl - 1) + (P.t.summonCount || 0) * (P.lvl('wanyao') || 0) * 0,
        ),
      );
    for (const a of this.allies.filter((a) => a.skill === S.id)) a.die();
    this.fx.ring(P.p.x, P.p.z, 2.5, S.color, 0.8);
    for (let i = 0; i < n + Math.floor(P.t.summonCount || 0); i++) {
      const a = Math.random() * 6.28,
        x = P.p.x + Math.cos(a) * 1.8,
        z = P.p.z + Math.sin(a) * 1.8,
        ok = this.world.walk(x, z);
      const al = await makeAlly(this, S.kind, lvl, ok ? x : P.p.x, ok ? z : P.p.z);
      al.skill = S.id;
      al.left = S.dur;
      this.scene.add(al.root);
      this.allies.push(al);
      this.fx.smoke(al.p.x, al.p.z, 0.8);
    }
  }
  removeAlly(a) {
    this.scene.remove(a.root);
    this.lib.release(a.root);
    if (a.ring) (this.scene.remove(a.ring), this.lib.release(a.ring));
    this.allies = this.allies.filter((x) => x !== a);
  }
  clearAllies() {
    for (const a of this.allies) {
      this.scene.remove(a.root);
      this.lib.release(a.root);
      if (a.ring) (this.scene.remove(a.ring), this.lib.release(a.ring));
    }
    this.allies = [];
  }
  // gỡ quái khỏi cảnh và giải phóng bộ nhớ GPU (trước đây không giải phóng: quái hồi sinh liên tục làm game lag dần)
  removeEnemy(e) {
    this.scene.remove(e.root);
    this.lib.release(e.root);
    if (e.aura) (this.scene.remove(e.aura), this.lib.release(e.aura), (e.aura = null));
    this.enemies = this.enemies.filter((x) => x !== e);
  }
  died() {
    this.auto.stop();
    this.say('Ngươi đã gục ngã');
    setTimeout(() => {
      $('dead').hidden = false;
    }, 1800);
  }
  async revive() {
    if (!this.world.def.town) {
      $('dead').hidden = true;
      await this.loadMap(this.world.def.home);
    }
    const P = this.player,
      T = this.world.def.town.at;
    $('dead').hidden = true;
    P.alive = true;
    P.life = P.maxLife;
    P.mana = P.maxMana;
    P.gold = Math.floor(P.gold * 0.9);
    P.busy = 0;
    P.order = null;
    P.path = null;
    P.poison = null;
    P.p.set(T[0] + 2, 0, T[1] + 3);
    this.camT.copy(P.p);
    P.animName = null;
    for (const e of this.enemies)
      if (e.alive && e.state === 'hunt') {
        e.state = 'home';
        e.path = null;
      }
    this.clearAllies();
    P.buffs = {};
    P.shield = 0;
    P.recalc();
    P.life = P.maxLife;
    this.save();
  }
  save() {
    const P = this.player;
    if (!P || this.noSave) return;
    this.lastSave = this.time;
    const s = {
      cls: P.cls,
      name: P.name,
      sex: P.sex,
      hair: P.hair,
      hairDye: P.hairDye,
      skin: P.skin,
      level: P.level,
      xp: P.xp,
      alloc: P.alloc,
      points: P.points,
      spoints: P.spoints,
      skills: P.skills,
      vars: P.vars || {},
      main: P.main || null,
      route: P.route ?? null,
      mem: P.mem || null,
      respecs: P.respecs || 0,
      bar: P.bar,
      tree: 2,
      gold: P.gold,
      inv: P.inv,
      equip: P.equip,
      belt: P.belt,
      tp: P.tp,
      mat: P.mat || 0,
      plus: P.plus || {},
      gems: P.gems || {},
      rebirth: P.rebirth || 0,
      kiep: P.kiep || 0,
      peak: P.peak || 0,
      stash: P.stash,
      outfits: P.outfits || [null, null, null],
      lockV: 1,
      statV: 2,
      freeRespec: !!P.freeRespec,
      look: P.look,
      visited: P.visited,
      rep: P.rep,
      prof: P.prof,
      jh: this.jh,
      map: this.mapId,
      towerFloor: this.towerFloor || 1,
      towerHome: this.towerHome || FIRST_MAP,
      towerBest: P.towerBest || 0,
      life: P.life,
      mana: P.mana,
      auto: this.auto.set,
      offline: this.offline.toSave(),
      daily: this.daily.toSave(),
    };
    try {
      const out = store.save(s);
      if (out) this.cloud.queue(out);
    } catch (e) {}
  }
  // chọn bản trên mạng (lúc xung đột / nhập mã chuyển máy): ghi đè bản trên máy rồi tải lại trang
  useRemote(data, rev) {
    this.noSave = true;
    store.save(data);
    this.cloud.keepRev(rev, data.at || 0);
    location.reload();
  }
}

const game = new Game();
window.__game = game;
window.__dev = { makeItem, makeSetItem, makePet, setCount, SETS, power }; // (cho tools/*.mjs thử)
// ẩn tab / tắt app trên điện thoại: lưu ngay, đẩy lên mạng ngay
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || !game.player) return;
  game.save();
  game.cloud.push();
});
$('revive').onclick = () => game.revive();
game.boot();
