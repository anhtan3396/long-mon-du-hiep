// The interface: orbs, belt, skills and experience along the bottom; the inventory and paper doll, the character and
// skills sheet, the shop and the smith, a person's words; tooltips, item labels on the ground, damage numbers, the
// automap; and the screen where a new hero is made.
import * as THREE from 'three';
// 16/12: các loại đồ đã có icon hình
const ITEM_ICONS = new Set(
  'jian dao qiang anqi shan fist body head acc arms legs feet amulet ring pet'.split(' '),
);
// 17/12 TASK4: 106 base có icon riêng <base>_r0..r4.png (Codex vẽ bằng Kiln)
const BASE_ICONS = new Set(["acc1", "acc18", "acc2", "acc30", "amulet", "amulet10", "amulet18", "amulet28", "amulet38", "anqi1", "anqi18", "anqi2", "anqi22b", "anqi26", "anqi3", "anqi34", "anqi38b", "anqi42", "arms1", "arms18", "arms2", "arms24b", "arms3", "arms30", "arms36b", "body1", "body16b", "body2", "body22", "body28b", "body3", "body30", "body38b", "body4", "body40", "dao1", "dao18", "dao2", "dao22b", "dao26", "dao3", "dao34", "dao38b", "dao42", "feet1", "feet18", "feet2", "feet22b", "feet3", "feet30", "feet36b", "fist1", "fist18", "fist2", "fist22b", "fist26", "fist3", "fist34", "fist38b", "fist42", "head1", "head16", "head2", "head20b", "head26", "head34b", "head38", "jian1", "jian18", "jian2", "jian22b", "jian26", "jian3", "jian34", "jian38b", "jian4", "jian42", "legs1", "legs18", "legs2", "legs3", "legs30", "pet", "qiang1", "qiang18", "qiang2", "qiang22b", "qiang26", "qiang3", "qiang34", "qiang38b", "qiang42", "ring", "ring12", "ring20", "ring30", "ring38", "shan1", "shan18", "shan2", "shan22b", "shan26", "shan3", "shan34", "shan38b", "shan42"]);
import { OFFLINE, fmt, fmtDur } from './offline.js';
import { today } from './daily.js';
import {
  REBIRTH,
  KIEP,
  reqLevel,
  reqGold,
  kiepGold,
  canRebirth,
  canKiep,
  rbPower,
  rbText,
} from './rebirth.js';
import { canForge, cost, RATE, MAX_PLUS, DROP_FROM, FORGE_SLOTS, plusOf } from './forge.js';
import {
  GEM_SLOTS,
  GEMS,
  GEM_KINDS,
  GEM_MAX,
  holesOf,
  gemId,
  gemName,
  gemText,
  gemCss,
  gemCount,
  mergeCost,
} from './gems.js';
import {
  CLASSES,
  STAT,
  STAT_KEYS,
  xpFor,
  skillDef,
  prereq,
  MAX_SKILL,
  PATHS,
  PATH_LVL,
  pathOf,
  pathLocked,
  maxLv,
  isMain,
  BAT,
  swingMul,
  BAR,
  KEYS,
  varsOf,
  VAR_REQ,
} from './data/classes.js';
import { SLOTS, POTIONS } from './data/items.js';
import { describe, value, makeItem, potion, plusBonus } from './items.js';
import {
  SECTS,
  REGIONS,
  CHINA,
  HEROES,
  heroName,
  title,
  smallSchools,
  PROF_NAMES,
  profBonus,
  profTier,
} from './data/jianghu.js';
import { MAPS } from './data/maps/index.js';
import { TOWER_MIN, towerLevel } from './data/tower.js';
import { canWield, sectFor, compare, power, score, diffText, slotFor } from './gear.js';
import { setsOwned } from './outfit.js';
import {
  LOOK_SHAPE,
  LOOK_HAIR,
  LOOK_HC,
  LOOK_BEARD,
  LOOK_SKINS,
  LOOK_GEAR,
  LOOK_DEFAULT,
  randomLook,
} from './rig/looks.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};
const EQ_ORDER = [
  'weapon',
  'head',
  'body',
  'acc',
  'amulet',
  'arms',
  'legs',
  'feet',
  'ring',
  'ring2',
  'pet',
];

// tên người chơi khác hiện trong bảng: không cho chèn HTML
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export class UI {
  constructor(g) {
    this.g = g;
    this.open = { L: null, R: null };
    this.labels = new Map();
    this.selSkill = 0;
    for (const b of document.querySelectorAll('#sys button')) b.onclick = () => g.key(b.dataset.k);
    $('belt').innerHTML = '';
    for (let i = 0; i < 2; i++) {
      const s = el(
        'div',
        'slot',
        `<span class="k">${i + 1}</span><span class="i"></span><span class="n"></span>`,
      );
      s.onclick = () => g.usePotion(i);
      $('belt').append(s);
    }
    this.tipEl = $('tip');
    if (g.touch)
      addEventListener(
        'pointerdown',
        (e) => {
          if (this.armed && !this.armed.contains(e.target)) this.untip();
        },
        true,
      );
    addEventListener('mousemove', (e) => {
      this.mx = e.clientX;
      this.my = e.clientY;
      if (!this.tipEl.hidden) this.placeTip();
    });
  }
  // ---------------------------------------------------------------- the bottom bar
  buildSkills() {
    const P = this.g.player,
      box = $('skills');
    box.innerHTML = '';
    P.bar.forEach((id, i) => {
      const S = id && P.skill(id),
        s = el(
          'div',
          'slot skill' +
            (S ? '' : ' empty') +
            (S && P.locked(id) ? ' locked' : '') +
            (S && P.mainSkill()?.id === S.id ? ' main' : ''),
          `<span class="k">${KEYS[i]}</span>${S ? S.icon : ''}<div class="cd"></div>`,
        );
      s.onclick = () => {
        this.selSkill = i;
        if (!S) {
          this.toggle('tree', 'R');
          return;
        }
        if (this.g.touch) this.g.castAtNearest(i);
        this.refresh();
      };
      s.onmouseenter = () =>
        this.tip(
          S
            ? this.skillTip(
                S,
                P.lvl(S.id),
                P.locked(S.id)
                  ? `<span class="bad">Tạm khóa: cần cấp ${S.req} (sau chuyển sinh)</span>`
                  : P.mainSkill()?.id === S.id
                    ? `⚔ Chiêu chủ lực: tự đánh lặp lại thay đòn tay khi tấn công. Nhấn ${KEYS[i]} để đánh 1 đòn`
                    : `Nhấn ${KEYS[i]} để thi triển, hoặc chọn rồi bấm chuột phải`,
              )
            : `<div class="hint">Ô trống: nhấn K mở Cây võ học để gắn võ học vào</div>`,
        );
      s.onmouseleave = () => this.untip();
      box.append(s);
    });
    this.refresh();
  }
  refresh() {
    const g = this.g,
      P = g.player;
    if (!P) return;
    document.querySelector('.orb.life .fill').style.height = (100 * P.life) / P.maxLife + '%';
    document.querySelector('.orb.life span').textContent = `${Math.ceil(P.life)} / ${P.maxLife}`;
    document.querySelector('.orb.mana .fill').style.height = (100 * P.mana) / P.maxMana + '%';
    document.querySelector('.orb.mana span').textContent = `${Math.floor(P.mana)} / ${P.maxMana}`;
    $('xp').firstChild.style.width = (100 * P.xp) / xpFor(P.level) + '%';
    $('xp').title = `Cấp ${P.level} · Kinh nghiệm ${P.xp} / ${xpFor(P.level)}`;
    [...$('belt').children].forEach((s, i) => {
      const b = P.belt[i];
      s.querySelector('.i').textContent = b && b.n ? POTIONS[b.kind].icon : '';
      s.querySelector('.n').textContent = b && b.n ? b.n : '';
      s.querySelector('.i').style.color = b && b.kind === 'hp' ? '#ff6050' : '#6090ff';
    });
    [...$('skills').children].forEach((s, i) => {
      const id = P.bar[i],
        S = id && P.skill(id);
      s.classList.toggle('sel', i === this.selSkill);
      if (!S) return;
      s.classList.toggle('nomana', P.mana < P.manaCost(S));
      s.querySelector('.cd').style.height = 100 * Math.max(0, (P.cds[S.id] || 0) / P.cdOf(S)) + '%';
    });
  }
  area(name, sub) {
    $('area').innerHTML = `${name}<small>${sub || ''}</small>`;
  }
  // ---------------------------------------------------------------- panels
  toggle(which, side) {
    if (this.open[side] === which) return this.close(side);
    this.open[side] = which;
    this.render();
  }
  close(side) {
    this.rbArm = false;
    // đóng bảng thưởng vắng mặt (×, Esc) cũng tính là nhận, không để mất thưởng
    if ((!side || side === 'R') && this.open.R === 'offlinePane' && this.g.offline?.pending)
      this.g.offline.claim();
    if (side) {
      this.open[side] = null;
    } else this.open = { L: null, R: null };
    this.render();
    this.untip();
  }
  render() {
    for (const side of ['L', 'R']) {
      const box = $('panel' + side),
        w = this.open[side];
      box.hidden = !w;
      if (!w) continue;
      box.innerHTML = '';
      const x = el('button', 'close', '×');
      x.onclick = () => this.close(side);
      box.append(x);
      this[w](box);
    }
  }
  // 16/12: icon hình vẽ bằng Kiln (public/icons/items/<id>.png); chữ cũ làm alt khi ảnh lỗi
  itemIcon(it) {
    const g = it.slot === 'weapon' ? it.kind : it.slot,
      id = BASE_ICONS.has(it.base) ? it.base : g; // 17/12: icon riêng từng món, thiếu thì dùng icon nhóm
    if (!ITEM_ICONS.has(g) && id === g) return it.icon;
    // 17/12: icon riêng theo độ hiếm (<id>_r0..r4), @2x cho màn hình nét
    const r = Math.min(4, Math.max(0, it.rarity | 0)),
      f = `${id}_r${r}.png`;
    return `<img class="iimg r${r}" src="icons/items/${f}" srcset="icons/items/${f} 1x, icons/items/@2x/${f} 2x" alt="${it.icon}" draggable="false">`;
  }
  // 1 ô đồ: biểu tượng, +cường hóa, số lượng thuốc, mũi tên so với đồ đang mặc, khóa
  itemCell(it, base) {
    const P = this.g.player,
      c = el('div', 'cell', it ? `<span class="c${it.rarity}">${this.itemIcon(it)}</span>` : '');
    if (!it) return c;
    c.prepend(el('div', 'q', ''));
    c.firstChild.style.background =
      ['', '#3050c0', '#c0a030', '#a06020', '#30a050'][it.rarity] || '';
    if (it.potion) c.append(el('i', 'cnt', '×' + (it.n ?? 1)));
    else if (!canWield(P.cls, it)) c.classList.add('nouse');
    else {
      const v = compare(P, it, base);
      if (v === 1) c.append(el('i', 'arw up', '▲'));
      else if (v === -1) c.append(el('i', 'arw dn', '▼'));
    }
    if (it.lock) c.append(el('i', 'lk', '🔒'));
    return c;
  }
  inv(box) {
    const P = this.g.player;
    box.append(el('h3', null, 'Hành trang'));
    const eq = el('div', 'equip');
    for (const s of EQ_ORDER) {
      const it = P.equip[s],
        c = el(
          'div',
          'eq' + (it ? '' : ' empty'),
          it
            ? `<b class="c${it.rarity}">${this.itemIcon(it)}</b>${plusOf(P, s) ? `<i class="plus">+${plusOf(P, s)}</i>` : ''}<span class="n">${it.name}</span>`
            : `<span class="n">${SLOTS[s]}${plusOf(P, s) ? ' +' + plusOf(P, s) : ''}</span>`,
        );
      if ((this.open.R === 'forgePane' || this.open.R === 'gemPane') && this.forgeSlot === s)
        c.classList.add('fsel');
      const gs = (it?.holes || []).filter(Boolean);
      if (gs.length)
        c.append(
          el(
            'i',
            'gdots',
            gs.map((id) => `<span style="background:${gemCss(id)}"></span>`).join(''),
          ),
        );
      c.onclick = () => {
        if (this.open.R === 'forgePane' || this.open.R === 'gemPane') return this.pickForge(s);
        if (!it) return;
        this.g.unequip(s);
      };
      this.hoverItem(
        c,
        it,
        () =>
          this.open.R === 'forgePane'
            ? 'Bấm để chọn ô cường hóa'
            : this.open.R === 'gemPane'
              ? 'Bấm để chọn ô khảm ngọc'
              : 'Bấm để tháo ra',
        false,
        null,
        s,
      );
      eq.append(c);
    }
    box.append(eq);
    const tools = el('div', 'invtools');
    for (const [t, f] of [
      ['Mặc đồ tốt nhất', () => this.g.equipBest()],
      [
        this.g.auto.set.autoEquip !== false ? 'Tự mặc đồ mạnh: Bật' : 'Tự mặc đồ mạnh: Tắt',
        () => {
          const A = this.g.auto.set;
          A.autoEquip = A.autoEquip === false;
          if (A.autoEquip) this.g.equipBest(true);
          this.g.save();
          this.render();
        },
      ],
      [
        this.g.auto.set.preferSet ? 'Ưu tiên gom bộ: Bật' : 'Ưu tiên gom bộ: Tắt',
        () => {
          const A = this.g.auto.set;
          A.preferSet = !A.preferSet;
          if (A.preferSet) this.g.equipBest(true);
          this.g.save();
          this.render();
        },
      ],
      ['Xếp túi', () => this.g.sortInv()],
      [
        this.lockMode ? 'Xong khóa' : 'Khóa đồ 🔒',
        () => ((this.lockMode = !this.lockMode), this.render()),
      ],
    ]) {
      const b = el('button', 'tg' + (t === 'Xong khóa' || t.endsWith(': Bật') ? ' on' : ''), t);
      b.onclick = f;
      tools.append(b);
    }
    box.append(tools);
    // phối đồ: mặc nguyên bộ 1 lần bấm + 3 bộ đồ lưu sẵn (bấm số để mặc, giữ nút Lưu rồi bấm số để lưu)
    const pool = [...Object.values(P.equip), ...P.inv, ...(this.g.inTown ? P.stash : [])].filter(
        Boolean,
      ),
      sets = setsOwned(P, pool).filter((x) => x.have >= 2);
    if (sets.length) {
      const row = el('div', 'invtools');
      row.append(el('span', 'dim', 'Mặc bộ:'));
      for (const x of sets.slice(0, 4)) {
        const b = el('button', 'tg c4', `${x.name} ${x.have}/${x.total}`);
        b.title = 'Mặc hết các món của bộ này, ô còn lại chọn đồ mạnh nhất';
        b.onclick = () => this.g.equipBest(false, x.id);
        row.append(b);
      }
      box.append(row);
    }
    const orow = el('div', 'invtools');
    orow.append(el('span', 'dim', this.saveMode ? 'Chọn ô để lưu:' : 'Bộ đồ lưu:'));
    for (let k = 0; k < 3; k++) {
      const has = !!P.outfits?.[k],
        b = el('button', 'tg' + (has ? ' on' : ''), `${k + 1}`);
      b.title = has ? 'Bấm để mặc bộ đồ đã lưu' : 'Chưa lưu';
      b.onclick = () => {
        if (this.saveMode) {
          this.saveMode = false;
          this.g.saveOutfit(k);
        } else this.g.loadOutfit(k);
      };
      orow.append(b);
    }
    const sv = el(
      'button',
      'tg' + (this.saveMode ? ' on' : ''),
      this.saveMode ? 'Hủy' : 'Lưu đồ đang mặc',
    );
    sv.onclick = () => ((this.saveMode = !this.saveMode), this.render());
    orow.append(sv);
    box.append(orow);
    // hai túi: Trang bị (ô đồ) và Túi ngọc (ngọc các cấp, chỉ xem — khảm / ghép ở Thợ rèn)
    const nGem = gemCount(P),
      tabs = el('div', 'toggles bagtabs');
    for (const [k, t] of [
      ['item', `Túi đồ ${P.inv.filter(Boolean).length}/${P.inv.length}`],
      ['gem', `Túi ngọc ${nGem}`],
    ]) {
      const b = el('button', 'tg' + ((this.bagTab || 'item') === k ? ' on' : ''), t);
      b.onclick = () => ((this.bagTab = k), this.untip(), this.render());
      tabs.append(b);
    }
    box.append(tabs);
    const base = score(P);
    if (this.bagTab === 'gem') {
      box.append(this.gemBag(P));
      box.append(
        el(
          'div',
          'gold',
          `Lực chiến <b class="cg">${base}</b> · Ngọc ${nGem} viên · Bạc ${P.gold}`,
        ),
      );
      return;
    }
    const grid = el('div', 'grid');
    for (let i = 0; i < P.inv.length; i++) {
      const it = P.inv[i],
        c = this.itemCell(it, base);
      if (this.lockMode) {
        c.onclick = () => it && this.g.toggleLock(i);
        grid.append(c);
        continue;
      }
      c.onclick = (e) => {
        if (!it) return;
        if (this.open.R === 'forgePane' || this.open.R === 'gemPane')
          this.pickForge(slotFor(P, it));
        else if (this.open.R === 'shopPane') this.g.sell(i);
        else if (this.open.R === 'stashPane') this.g.toStash(i);
        else if (e.shiftKey) this.g.dropFromInv(i);
        else if (it.potion) this.g.beltPotion(i);
        else this.g.equip(i);
      };
      c.oncontextmenu = (e) => {
        e.preventDefault();
        if (it && this.open.R === 'shopPane') this.g.sell(i);
      };
      this.hoverItem(
        c,
        it,
        () =>
          this.open.R === 'forgePane' || this.open.R === 'gemPane'
            ? 'Bấm để chọn ô này'
            : this.open.R === 'shopPane'
              ? `Bấm để bán: ${value(it)} lượng`
              : this.open.R === 'stashPane'
                ? 'Bấm để cất vào kho'
                : it && it.potion
                  ? it.potion === 'tp'
                    ? 'Bấm để cất vào túi phù'
                    : 'Bấm để nạp vào thắt lưng'
                  : 'Bấm để trang bị · Shift+bấm để vứt bỏ',
        true,
      );
      grid.append(c);
    }
    box.append(grid);
    box.append(
      el(
        'div',
        'gold',
        `Lực chiến <b class="cg">${base}</b> · Hành trang ${P.inv.filter(Boolean).length} / ${P.inv.length} · Bạc ${P.gold} · Huyền Thiết ${P.mat || 0} · Hồi Thành Phù ${P.tp}`,
      ),
    );
  }
  char(box) {
    const P = this.g.player;
    box.append(el('h3', null, P.name));
    box.append(
      el(
        'div',
        'row2',
        `<span>${P.C.name}</span><span>${rbText(P) ? `<b class="cg">${rbText(P)}</b> · ` : ''}Cấp ${P.level}</span>`,
      ),
    );
    box.append(
      el('div', 'row2', `<span>Kinh nghiệm</span><span>${P.xp} / ${xpFor(P.level)}</span>`),
    );
    box.append(el('div', 'row2', `<span>Lực chiến</span><span class="cg">${power(P)}</span>`));
    box.append(el('div', 'row2', `<span>Điểm tiềm năng</span><span class="cg">${P.points}</span>`));
    const HINT = {
      str: '+1,5% sát thương',
      dex: '+0,6% sát thương, tốc đánh, phòng thủ',
      vit: '+4 sinh lực',
      ene: '+3 nội lực, giảm tiêu hao chiêu',
      luk: 'chí mạng, né tránh, Tầm Bảo',
    };
    for (const k of STAT_KEYS) {
      const r = el(
        'div',
        'stat',
        `<span>${STAT[k]}<small class="sh">${HINT[k]}</small></span><span>${P[k]}</span>`,
      );
      for (const n of [1, 5]) {
        const b = el('button', null, n === 1 ? '+' : '+5');
        b.disabled = !P.points;
        b.onclick = () => this.g.addStat(k, n);
        r.append(b);
      }
      box.append(r);
    }
    const sr = el('div', 'toggles');
    const all = el('button', 'tg', 'Cộng hết (theo phái)');
    all.disabled = !P.points;
    all.onclick = () => this.g.addAllStats();
    const rc = this.g.respecCost(),
      rs = el('button', 'tg', rc ? `Tẩy điểm (${rc} lượng)` : 'Tẩy điểm (miễn phí)');
    rs.onclick = () => {
      if (this.respecArm !== true) {
        this.respecArm = true;
        rs.textContent = 'Bấm lần nữa để tẩy điểm';
        return;
      }
      this.respecArm = false;
      this.g.respec();
    };
    const au = el('button', 'tg' + (this.g.auto.set.autoStat ? ' on' : ''), 'Tự cộng khi lên cấp');
    au.onclick = () => {
      this.g.auto.set.autoStat = !this.g.auto.set.autoStat;
      if (this.g.auto.set.autoStat) this.g.addAllStats();
      this.g.save();
      this.render();
    };
    sr.append(all, au, rs);
    box.append(sr);
    const [a, b] = P.wdmg,
      m = P.dmgMul();
    for (const [k, v] of [
      [
        'Sát thương',
        `${Math.round(a * m)}–${Math.round(b * m)}${P.t.fire ? ` + hỏa ${P.t.fire}` : ''}`,
      ],
      ['Phòng thủ', P.def],
      ['Sinh lực', `${Math.ceil(P.life)} / ${P.maxLife}`],
      ['Nội lực', `${Math.floor(P.mana)} / ${P.maxMana}`],
      ['Tốc độ đánh', `+${Math.round((P.t.aspd || 0) + P.dexAspd)}%`],
      ['Giảm tiêu hao chiêu', `${Math.round(P.costCut)}%`],
      ['Tốc độ chạy', `+${P.t.move}%`],
      ['Hút máu', `${P.t.leech}%`],
      ...(P.t.manaLeech ? [['Hút nội lực', `${P.t.manaLeech}%`]] : []),
      ...(P.t.pierce ? [['Phá giáp', `${Math.min(60, P.t.pierce)}%`]] : []),
      ['Tầm Bảo', `+${P.t.find}%`],
      ...(P.t.goldPct ? [['Lượng bạc nhặt', `+${P.t.goldPct}%`]] : []),
    ])
      box.append(el('div', 'row2', `<span>${k}</span><span>${v}</span>`));
    for (const [k, v] of [
      ['Chí mạng', `${Math.round(P.crit)}%`],
      ['Né tránh', `${Math.round(P.dodge)}%`],
      ['Đỡ đòn', `${Math.round(P.block)}%`],
      ['Giảm sát thương', `${Math.round(P.dr)}%`],
    ])
      box.append(el('div', 'row2', `<span>${k}</span><span>${v}</span>`));
    this.rebirthBox(box);
    const buffs = Object.values(P.buffs);
    if (buffs.length)
      box.append(
        el(
          'div',
          'row2',
          `<span>Đang vận công</span><span class="cg">${buffs.map((b) => `${b.name} ${Math.ceil(b.t)} giây`).join(', ')}</span>`,
        ),
      );
    box.append(el('h3', null, 'Giang hồ'));
    box.append(
      el('div', 'row2', `<span>Danh vọng</span><span class="cg">${P.rep} · ${title(P.rep)}</span>`),
    );
    box.append(
      el(
        'div',
        'row2',
        `<span>Giang Hồ Bảng</span><span>Hạng ${this.g.rank()} (trong ${HEROES.length + 1} người)</span>`,
      ),
    );
    box.append(el('h4', null, 'Thông thạo binh khí (ra chiêu là tăng, không giới hạn)'));
    for (const [k, n] of Object.entries(PROF_NAMES)) {
      const v = (P.prof || {})[k] || 0;
      box.append(
        el(
          'div',
          'row2',
          `<span>${n} · ${profTier(v)}</span><span>${v.toLocaleString()} · <b class="cg">Sát thương +${profBonus(v)}%</b></span>`,
        ),
      );
    }
    box.append(el('h3', null, 'Võ học'));
    box.append(
      el(
        'div',
        'row2',
        `<span>${P.C.name} · Chưởng môn ${P.C.leader}</span><span>Điểm võ học <b class="cg">${P.spoints}</b></span>`,
      ),
    );
    const tb = el('button', 'btn', 'Mở Cây võ học (K)');
    tb.onclick = () => {
      this.open.R = 'tree';
      this.render();
    };
    box.append(tb);
    const lb = el('button', 'btn', 'Ngoại hình (V)');
    lb.onclick = () => {
      this.open.L = 'look';
      this.render();
    };
    box.append(lb);
  }
  // ---------------------------------------------------------------- 紙娃娃: the hero's own look, changed as you watch
  look(box) {
    const g = this.g,
      P = g.player,
      old = P.look || {};
    const L = (P.look = {
      ...LOOK_DEFAULT,
      ...old,
      shape: { ...(old.shape || {}) },
      gear: { ...(old.gear || {}) },
    });
    box.append(el('h3', null, 'Ngoại hình'));
    const redo = async () => {
      await P.dress();
      g.save();
      this.render();
    };
    const btns = (title, opts, cur, set) => {
      box.append(el('h4', null, title));
      const r = el('div', 'toggles');
      for (const [v, t] of opts) {
        const b = el('button', 'tg' + (v === cur ? ' on' : ''), t);
        b.onclick = () => {
          set(v);
          redo();
        };
        r.append(b);
      }
      box.append(r);
    };
    const top = el('div', 'toggles'),
      dice = el('button', 'tg', '🎲 Ngẫu nhiên'),
      reset = el('button', 'tg', 'Hoàn nguyên');
    dice.onclick = () => {
      const r = randomLook(P.sex);
      P.hair = r.hair;
      P.skin = r.skin;
      delete r.hair;
      delete r.skin;
      P.look = r;
      redo();
    };
    reset.onclick = () => {
      P.look = structuredClone(LOOK_DEFAULT);
      redo();
    };
    top.append(dice, reset);
    box.append(top);
    box.append(el('h4', null, 'Dáng người & mặt'));
    for (const [k, name, lo, hi] of LOOK_SHAPE) {
      const r = el('div', 'slider', `<span>${name}</span>`),
        inp = el('input');
      Object.assign(inp, {
        type: 'range',
        min: lo,
        max: hi,
        step: 0.01,
        value: L.shape[k] ?? (k === 'hunch' ? 0 : 1),
      });
      inp.oninput = () => {
        L.shape[k] = +inp.value;
        P.ch.shape[k] = +inp.value;
      };
      inp.onchange = () => g.save();
      r.append(inp);
      box.append(r);
    }
    btns('Kiểu tóc', LOOK_HAIR[P.sex], P.hair ?? null, (v) => (P.hair = v));
    btns('Màu tóc', LOOK_HC, L.hc, (v) => (L.hc = v));
    if (P.sex !== 'female') btns('Râu ria', LOOK_BEARD, L.beard, (v) => (L.beard = v));
    box.append(el('h4', null, 'Màu da'));
    const sk = el('div', 'toggles');
    for (const c of LOOK_SKINS) {
      const b = el('button', 'tg swatch' + (P.skin === c ? ' on' : ''));
      b.style.background = c;
      b.onclick = () => {
        P.skin = c;
        redo();
      };
      sk.append(b);
    }
    box.append(sk);
    for (const [k, title, opts] of LOOK_GEAR) {
      if (k === 'pin' && P.sex !== 'female') continue;
      btns(title, opts, L.gear[k] ?? null, (v) => (L.gear[k] = v));
    }
    const r = el('div', 'slider', '<span>Màu phụ kiện</span>'),
      hue = el('input');
    Object.assign(hue, { type: 'range', min: 0, max: 1, step: 0.01, value: L.hue });
    hue.style.background = 'linear-gradient(90deg,#f33,#ff3,#3f3,#3ff,#33f,#f3f,#f33)';
    hue.onchange = () => {
      L.hue = +hue.value;
      redo();
    };
    r.append(hue);
    box.append(r);
    box.append(
      el(
        'p',
        'row2',
        '<span>Trang bị đang mặc sẽ phủ lên ngoại hình (đội mũ thì không thấy trang sức tóc và trâm cài). Khi mở bảng này, camera sẽ phóng to vào nhân vật.</span>',
      ),
    );
  }
  // ---------------------------------------------------------------- 江湖: the map of China, the 江湖榜, the sects
  jianghu(box) {
    const g = this.g,
      P = g.player,
      tab = this.jhTab || 'map';
    box.append(el('h3', null, 'Giang hồ'));
    const tabs = el('div', 'toggles');
    for (const [k, t] of [
      ['map', 'Giang Hồ Đồ'],
      ['rank', 'Giang Hồ Bảng'],
      ...(g.cloud.enabled ? [['world', 'Thiên Hạ Bảng']] : []),
      ['sects', 'Môn phái'],
      ['news', 'Tin đồn giang hồ'],
    ]) {
      const b = el('button', 'tg' + (k === tab ? ' on' : ''), t);
      b.onclick = () => {
        this.jhTab = k;
        this.render();
      };
      tabs.append(b);
    }
    box.append(tabs);
    if (tab === 'map') {
      const here = MAPS[g.mapId].region,
        W = 440,
        H = 340,
        c = el('canvas', 'jhmap');
      c.width = W;
      c.height = H;
      c.style.width = '100%';
      box.append(c);
      const X = (lon) => ((lon - 68) / 69) * W, // (13/12: rộng thêm cho Phù Tang / Thông Lĩnh)
        Y = (lat) => ((54.5 - lat) / 36) * H,
        x = c.getContext('2d');
      x.fillStyle = '#1c140c';
      x.fillRect(0, 0, W, H);
      x.beginPath();
      CHINA.forEach(([lo, la], i) => (i ? x.lineTo(X(lo), Y(la)) : x.moveTo(X(lo), Y(la))));
      x.closePath();
      x.fillStyle = '#3a2c1c';
      x.fill();
      x.strokeStyle = '#8a6a3a';
      x.lineWidth = 1.5;
      x.stroke();
      x.strokeStyle = 'rgba(200,170,110,.35)';
      x.lineWidth = 1;
      for (const [id, R] of Object.entries(REGIONS))
        for (const n of R.links)
          if (id < n) {
            x.beginPath();
            x.moveTo(X(R.lon), Y(R.lat));
            x.lineTo(X(REGIONS[n].lon), Y(REGIONS[n].lat));
            x.stroke();
          }
      const nodes = [];
      for (const [id, R] of Object.entries(REGIONS)) {
        const px = X(R.lon),
          py = Y(R.lat),
          cur = id === here;
        nodes.push({ id, px, py, R });
        x.beginPath();
        x.arc(px, py, cur ? 7 : 5, 0, 7);
        x.fillStyle = cur ? '#ff5040' : P.visited.includes(id) ? '#e8c870' : '#5a4a36';
        x.fill();
        x.strokeStyle = '#000';
        x.stroke();
      }
      // the names: beside each place, on whichever side is free of the dots and names already put down
      x.font = '12px serif';
      const boxes = nodes.map((n) => [n.px - 6, n.py - 6, 12, 12]),
        hit = (b) =>
          boxes.some(
            (o) =>
              b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1],
          );
      for (const n of nodes) {
        const t = `${n.R.name} ${n.R.level}`,
          w = x.measureText(t).width + 2;
        const opts = [
          [8, -7],
          [-w - 8, -7],
          [-w / 2, -21],
          [-w / 2, 7],
          [8, 4],
          [-w - 8, 4],
          [8, -18],
          [-w - 8, -18],
        ].map(([dx, dy]) => [n.px + dx, n.py + dy, w, 14]);
        const b = opts.find((o) => !hit(o)) || opts[0];
        boxes.push(b);
        x.fillStyle = 'rgba(28,20,12,.7)';
        x.fillRect(b[0], b[1], b[2], b[3]);
        x.fillStyle = P.visited.includes(n.id) ? '#f0e0c0' : '#8a7a62';
        x.fillText(t, b[0] + 1, b[1] + 11);
      }
      c.onclick = (ev) => {
        const r = c.getBoundingClientRect(),
          mx = ((ev.clientX - r.left) / r.width) * W,
          my = ((ev.clientY - r.top) / r.height) * H;
        const n = nodes.find((o) => Math.hypot(o.px - mx, o.py - my) < 12);
        if (n) {
          this.jhSel = n.id;
          this.render();
        }
      };
      const sel = this.jhSel && REGIONS[this.jhSel];
      if (sel) {
        const sects = (sel.sects || []).map((k) => SECTS[k]),
          gangs = sel.made ? [] : smallSchools(this.jhSel);
        box.append(el('h4', null, `${sel.name} · Cấp ${sel.level}`));
        box.append(
          el(
            'div',
            'row2',
            `<span>Môn phái</span><span>${sects.map((S) => `${S.name}${S.rank === 'major' ? '' : ' (tiểu phái)'}`).join(', ') || '—'}</span>`,
          ),
        );
        if (gangs.length)
          box.append(
            el(
              'div',
              'row2',
              `<span>Tiểu bang phái</span><span>${gangs.map((x) => x.name).join(', ')}</span>`,
            ),
          );
        const hs = HEROES.filter((h) => h.home === this.jhSel).slice(0, 6);
        if (hs.length)
          box.append(
            el(
              'div',
              'row2',
              `<span>Cao thủ hay lui tới</span><span>${hs.map(heroName).join(', ')}</span>`,
            ),
          );
        const M = MAPS[this.jhSel],
          can = g.canRide(this.jhSel) && this.jhSel !== g.mapId,
          cost = 15 * g.hops(here, this.jhSel);
        const b = el(
          'button',
          'btn',
          can
            ? `Cưỡi ngựa đến (${cost} lượng)`
            : this.jhSel === g.mapId
              ? 'Ngươi đang ở đây'
              : !M?.town
                ? 'Không có trạm dịch'
                : `Cần cấp ${M.level}`,
        );
        b.disabled = !can;
        b.onclick = () => g.ride(this.jhSel);
        box.append(b);
      } else
        box.append(
          el(
            'p',
            'row2',
            '<span>Bấm vào một nơi trên bản đồ để xem môn phái và cao thủ ở đó. Chấm đỏ là chỗ ngươi đang đứng.</span>',
          ),
        );
      // dịch chuyển nhanh kiểu MU: danh sách mọi thành, đủ cấp (hoặc đã đến) là đi được, đứng đâu cũng đi
      const fast = el('div', 'fastmap');
      fast.append(el('div', 'row2', '<span>Dịch chuyển nhanh (đủ cấp là đi được):</span>'));
      for (const M of Object.values(MAPS)
        .filter((m) => m.town)
        .sort((a, b) => a.level - b.level)) {
        const ok = g.canRide(M.id) && M.id !== g.mapId,
          bt = el(
            'button',
            'tg' + (M.id === g.mapId ? ' on' : ''),
            `${M.name} · Cấp ${M.level}${ok ? ` · ${15 * g.hops(here, M.id)}💰` : ''}`,
          );
        bt.disabled = !ok;
        bt.onclick = () => g.ride(M.id);
        fast.append(bt);
      }
      box.append(fast);
      // Thông Thiên Tháp: tháp thử thách không giới hạn tầng (từ cấp TOWER_MIN)
      const tw = el('div', 'fastmap'),
        best = P.towerBest || 0;
      tw.append(
        el(
          'div',
          'row2',
          `<span>Thông Thiên Tháp (cần cấp ${TOWER_MIN}, mỗi tầng quái +2 cấp):</span><span>Cao nhất: tầng ${best}</span>`,
        ),
      );
      for (const f of [...new Set([1, Math.max(1, best - 4), best, best + 1])].filter(
        (f) => f >= 1,
      )) {
        const bt = el('button', 'tg', `Tầng ${f} · quái cấp ${towerLevel(f)}`);
        bt.disabled = P.level < TOWER_MIN || f > best + 1;
        bt.onclick = () => g.enterTower(f);
        tw.append(bt);
      }
      box.append(tw);
    } else if (tab === 'world') {
      this.worldRank(box);
    } else if (tab === 'rank') {
      const list = HEROES.map((h) => ({
        name: heroName(h),
        sect: h.sect ? SECTS[h.sect].name : 'Tán nhân',
        lv: g.jh.heroes[h.i].lv,
        rep: g.jh.heroes[h.i].rep,
        down: g.jh.heroes[h.i].down > Date.now(),
      }));
      list.push({ name: P.name, sect: P.C.name, lv: P.level, rep: P.rep, me: true });
      list.sort((a, b) => b.rep - a.rep);
      box.append(
        el(
          'div',
          'row2',
          `<span>Danh vọng của ngươi <b class="cg">${P.rep}</b> (${title(P.rep)})</span><span>Hạng ${g.rank()}</span>`,
        ),
      );
      const t = el('div', 'ranks');
      list.forEach((r, k) =>
        t.append(
          el(
            'div',
            'rk' + (r.me ? ' me' : ''),
            `<span>${k + 1}</span><span>${r.name}${r.down ? '<i>(bị thương)</i>' : ''}</span><span>${r.sect}</span><span>Cấp ${r.lv}</span><span>${r.rep}</span>`,
          ),
        ),
      );
      box.append(t);
      setTimeout(() => {
        const me = t.querySelector('.me');
        if (me) me.scrollIntoView({ block: 'center' });
      }, 0);
    } else if (tab === 'sects') {
      for (const [rank, head] of [
        ['major', 'Thập lục đại phái'],
        ['minor', 'Bát tiểu phái'],
      ]) {
        box.append(el('h4', null, head));
        for (const S of Object.values(SECTS).filter((x) => x.rank === rank))
          box.append(
            el(
              'div',
              'row2',
              `<span>${S.name} · <i>${S.art}</i></span><span>${REGIONS[S.region].name} · Chưởng môn ${S.leader}</span>`,
            ),
          );
      }
      box.append(el('h4', null, 'Tiểu bang phái các nơi'));
      for (const [id, R] of Object.entries(REGIONS))
        if (!R.made)
          box.append(
            el(
              'div',
              'row2',
              `<span>${R.name}</span><span>${smallSchools(id)
                .map((x) => x.name)
                .join(', ')}</span>`,
            ),
          );
    } else {
      box.append(
        el(
          'p',
          'row2',
          '<span>Một trăm lẻ tám cao thủ nổi danh giang hồ cũng đang bôn ba khắp nơi, tích lũy danh vọng. Gặp họ ngoài thành (vòng sáng đỏ), đánh thắng sẽ đoạt được một phần danh vọng của họ.</span>',
        ),
      );
      for (const t of g.jh.log.slice(0, 30)) box.append(el('div', 'row2', `<span>${t}</span>`));
    }
  }
  // a line of news from the 江湖, at the top left for a while
  news(t) {
    let n = $('news');
    if (!n) {
      n = el('div');
      n.id = 'news';
      document.body.append(n);
    }
    const d = el('div', null, t);
    n.prepend(d);
    while (n.children.length > 4) n.lastChild.remove();
    setTimeout(() => d.remove(), 9000);
  }
  skillTip(S, lv, hint = '') {
    const n = Math.max(1, lv),
      rows = [
        `<div class="nm cg">${S.name}${S.variant ? ` (${S.variant})` : ''}${S.ult ? ' · Tuyệt kỹ' : ''} · ${lv ? `Tầng ${lv}` : 'Chưa học'}</div>`,
        `<div class="ty">${S.desc}</div>`,
      ];
    const VL = varsOf(S);
    if (VL && S.type !== 'passive') {
      const cur = this.g.player.vars && this.g.player.vars[S.id];
      rows.push(
        `<div class="af">${lv >= VAR_REQ ? 'Biến chiêu' : `Biến chiêu (mở ở tầng ${VAR_REQ})`}: ${VL.map((V, i) => `<span class="${cur === i && lv >= VAR_REQ ? 'cg' : ''}">${V.name}: ${V.desc}</span>`).join(' · ')}</div>`,
      );
    }
    if (S.type === 'passive')
      rows.push(
        `<div class="af">${Object.entries(S.mods)
          .map(
            ([k, v]) =>
              `${{ manaRegen: 'Hồi nội lực', frostDmg: 'ST hàn băng', move: 'Tốc chạy%', dodge: 'Né tránh%', fire: 'ST hỏa diệm', burnPct: 'Thiêu đốt%', lifePct: 'Sinh lực%', defPct: 'Phòng thủ%', poisonPct: 'Độc%', dmgPct: 'Sát thương%', crit: 'Chí mạng%', thorns: 'Phản đòn', block: 'Đỡ đòn%', leech: 'Hút máu%', aspd: 'Tốc đánh%', regen: 'Hồi sinh lực', mana: 'Nội lực', summonPct: 'Sức triệu hồi%', summonLeech: 'Triệu hồi hút máu%', summonCount: 'Số triệu hồi', comboPct: 'Liên chiêu: chiêu nối sau mạnh thêm%', nextCrit: 'Dùng chiêu: đòn sau chắc chí mạng%', killCd: 'Hạ địch: mọi chiêu hồi nhanh (giây)', stackDmg: 'Mỗi đòn trúng liên tiếp +% sát thương (tối đa 10 lần)', burnBlast: 'Địch đang cháy chết thì nổ, sát thương % binh khí', poisonSpread: 'Địch trúng độc chết thì độc lây sang xung quanh%', critMana: 'Chí mạng hồi nội lực', blockHeal: 'Đỡ đòn hồi % sinh lực', lowDr: 'Máu dưới 35%: giảm sát thương nhận%', stunDmg: 'Đánh địch đang choáng +% sát thương', killHeal: 'Hạ địch hồi % sinh lực', allyDmg: 'Mỗi linh thú đang sống +% sát thương', killRush: 'Hạ địch: tốc đánh +% trong 4 giây', extraProj: 'Chiêu phóng có % bắn thêm đạo' }[k] || k} +${+(v * n).toFixed(2)}`,
          )
          .join(', ')}</div>`,
      );
    else if (isMain(S)) {
      const P = this.g.player,
        T = ((BAT[P.kind] || BAT.none) * swingMul(S)) / P.aspd;
      rows.push(
        `<div class="af">⚔ Chiêu chủ lực: tự đánh lặp lại thay đòn tay · nhịp ${T.toFixed(2)} giây/đòn (theo binh khí và tốc đánh) · ${P.mainCost(S)} nội lực/đòn</div>`,
      );
      if (S.dmg && S.dmg[0])
        rows.push(
          `<div>Uy lực ${Math.round((S.dmg[0] + S.dmg[1] * (n - 1)) * 100)}% (mỗi tầng +${Math.round(S.dmg[1] * 100)}%)</div>`,
        );
    } else {
      rows.push(
        `<div>Nội lực ${Math.round(S.mana)} · Hồi chiêu ${+S.cd.toFixed(1)} giây (cố định, giảm bằng "giảm hồi chiêu")</div>`,
      );
      if (S.dmg && S.dmg[0])
        rows.push(
          `<div>Uy lực ${Math.round((S.dmg[0] + S.dmg[1] * (n - 1)) * 100)}% (mỗi tầng +${Math.round(S.dmg[1] * 100)}%)</div>`,
        );
      if (S.type === 'buff')
        rows.push(
          `<div class="af">Kéo dài ${S.dur} giây: ${Object.entries(S.mods)
            .map(
              ([k, v]) =>
                `${{ def: 'Phòng thủ', thornsFrost: 'Làm chậm kẻ đánh', crit: 'Chí mạng%', dmgPct: 'Sát thương%', aspd: 'Tốc đánh%', dr: 'Giảm ST%', shield: 'Hộ thể', defPct: 'Phòng thủ%', summonPct: 'Sức triệu hồi%' }[k] || k} ${Array.isArray(v) ? Math.round(v[0] + v[1] * (n - 1)) : v}`,
            )
            .join(', ')}</div>`,
        );
      if (S.type === 'summon')
        rows.push(
          `<div class="af">Triệu hồi ${Math.floor(S.count[0] + S.count[1] * (n - 1))} con, kéo dài ${S.dur} giây</div>`,
        );
      if (S.type === 'heal')
        rows.push(
          `<div class="af">Hồi ${Math.round((S.heal[0] + S.heal[1] * (n - 1)) * 100)}% sinh lực</div>`,
        );
    }
    rows.push(
      `<div class="hint">Cần cấp ${S.req}${prereq(this.g.player.cls, S.id, this.g.player.route) ? ` · Cần học trước "${skillDef(this.g.player.cls, prereq(this.g.player.cls, S.id, this.g.player.route)).name}"` : ''}${hint ? '<br>' + hint : ''}</div>`,
    );
    return rows.join('');
  }
  tree(box) {
    const g = this.g,
      P = g.player,
      C = P.C;
    box.append(el('h3', null, `Võ học ${C.name}`));
    box.append(
      el(
        'div',
        'row2',
        `<span>Chưởng môn ${C.leader}</span><span>Điểm võ học <b class="cg">${P.spoints}</b></span>`,
      ),
    );
    // lộ tuyến (đợt 2)
    const PL = PATHS[P.cls];
    if (PL) {
      const pb = el('div', 'paths');
      if (P.route == null && P.level >= PATH_LVL) {
        pb.append(
          el('div', 'ptitle cg', 'Chọn lộ tuyến (chiêu và nội công của lộ kia sẽ bị khoá):'),
        );
        PL.forEach((L, k) => {
          const b = el('button', 'pathb', `<b>${L.name}</b><br><span>${L.desc}</span>`);
          b.onclick = () => g.choosePath(k);
          pb.append(b);
        });
      } else if (P.route == null)
        pb.append(
          el(
            'div',
            'ptitle',
            `Cấp ${PATH_LVL} chọn lộ tuyến: ${PL.map((L) => `<b>${L.name}</b>`).join(' hoặc ')}. Trước đó học tự do.`,
          ),
        );
      else
        pb.append(
          el(
            'div',
            'ptitle',
            `Lộ tuyến: <b class="cg">${PL[P.route].name}</b> · ${PL[P.route].desc}`,
          ),
        );
      if (P.mem && skillDef(P.cls, P.mem.id))
        pb.append(
          el(
            'div',
            'ptitle c4',
            `Ký ức tiền kiếp: ${skillDef(P.cls, P.mem.id).name} tầng ${P.mem.lv} (giữ từ lộ ${PL[P.mem.path]?.name || ''})`,
          ),
        );
      const cost = g.respecCost(),
        rb = el(
          'button',
          'respec',
          `Tẩy điểm võ học${cost ? ` (${cost} lượng)` : ' (miễn phí lần đầu)'}`,
        );
      rb.onclick = () => {
        if (confirm('Trả lại toàn bộ điểm võ học và chọn lại lộ tuyến?')) g.respec();
      };
      if (Object.keys(P.skills).length) pb.append(rb);
      box.append(pb);
    }
    const cols = el('div', 'tree');
    cols.style.gridTemplateColumns = `repeat(${C.tree.length}, 1fr)`; // (phái có nhánh thứ 4: 4 cột)
    for (const br of C.tree) {
      const col = el('div', 'branch', `<div class="bname">${br.name}</div>`);
      for (const S of br.skills) {
        const lv = P.skills[S.id] ? P.lvl(S.id) || P.skills[S.id] : 0,
          pk = pathOf(P.cls, S.id),
          off = pathLocked(P.cls, P.route, S.id),
          lk = P.locked(S.id) && !!P.skills[S.id],
          pre = prereq(P.cls, S.id, P.route),
          mx = maxLv(S),
          open = !off && P.level >= S.req && (!pre || P.lvl(pre) > 0),
          can = open && P.spoints > 0 && (P.skills[S.id] || 0) < mx;
        const t = el(
          'div',
          'tnode' +
            (lk ? ' locked' : lv ? ' got' : open ? '' : ' locked') +
            (S.type === 'passive' ? ' pass' : '') +
            (off ? ' offpath' : ''),
          `<div class="ti">${S.icon}</div><div class="tn">${S.name}</div><div class="tl">${lv}/${mx}</div>`,
        );
        if (PL && pk != null) t.append(el('div', 'tpath', PL[pk].name));
        if (off) t.append(el('div', 'treq', 'Lộ khác'));
        else if (!open) t.append(el('div', 'treq', `Cấp ${S.req}`));
        t.onmouseenter = () =>
          this.tip(
            this.skillTip(
              P.skill(S.id) || S,
              lv,
              can
                ? 'Bấm + để học thêm 1 tầng'
                : lv && isMain(S)
                  ? 'Bấm ⚔ để chọn làm chiêu chủ lực, Q W E R để gắn lên thanh kỹ năng'
                  : lv && S.type !== 'passive'
                    ? 'Bấm Q W E R để gắn lên thanh kỹ năng'
                    : '',
            ),
          );
        t.onmouseleave = () => this.untip();
        const btns = el('div', 'tbtns');
        if (can) {
          const b = el('button', 'plus', '+');
          b.onclick = (e) => {
            e.stopPropagation();
            g.addSkill(S.id);
            this.tip(this.skillTip(P.skill(S.id) || S, P.lvl(S.id)));
          };
          btns.append(b);
        }
        // biến chiêu: tầng VAR_REQ trở lên chọn 1 trong 2 kiểu
        const VL = varsOf(S);
        if (VL && S.type !== 'passive' && lv >= VAR_REQ) {
          const vb = el('div', 'tvars');
          VL.forEach((V, vi) => {
            const b = el('button', 'var' + (P.vars && P.vars[S.id] === vi ? ' on' : ''), V.name);
            b.title = V.desc;
            b.onclick = (e) => {
              e.stopPropagation();
              g.setVar(S.id, vi);
              this.tip(this.skillTip(P.skill(S.id), P.lvl(S.id)));
            };
            vb.append(b);
          });
          t.append(vb);
        }
        if (lv && isMain(S) && !lk) {
          const on = P.mainSkill()?.id === S.id,
            b = el('button', 'mainb' + (on ? ' on' : ''), '⚔');
          b.title = on ? 'Đang là chiêu chủ lực' : 'Chọn làm chiêu chủ lực';
          b.onclick = (e) => {
            e.stopPropagation();
            g.setMain(S.id);
          };
          btns.append(b);
        }
        if (lv && S.type !== 'passive')
          for (let i = 0; i < BAR; i++) {
            const b = el('button', 'key' + (P.bar[i] === S.id ? ' on' : ''), KEYS[i]);
            b.onclick = (e) => {
              e.stopPropagation();
              g.bindSkill(i, S.id);
            };
            btns.append(b);
          }
        t.append(btns);
        col.append(t);
      }
      cols.append(col);
    }
    box.append(cols);
    box.append(
      el(
        'p',
        'row2',
        `<span>Mỗi lần lên cấp được 1 điểm võ học (mỗi 5 cấp được 2 điểm). Võ học đã học thì bấm Q W E R D F để gắn lên thanh kỹ năng (6 ô); treo máy tự dùng cả võ học chưa gắn; võ học bị động học xong là có hiệu lực mãi. Chiêu chủ động lên tầng ${VAR_REQ} thì chọn được 1 trong 2 kiểu biến chiêu, đổi lúc nào cũng được.<br>⚔ Chiêu chủ lực: mỗi lúc 1 chiêu, nhân vật tự đánh lặp lại thay đòn tay, nhanh hay chậm theo binh khí và tốc đánh. Các chiêu khác hồi chiêu cố định, tốc đánh không ảnh hưởng.</span>`,
      ),
    );
  }
  shopPane(box) {
    const g = this.g,
      P = g.player,
      npc = this.shopNpc;
    box.append(el('h3', null, npc.name));
    if (npc.role === 'smith') box.append(this.smithTabs('shopPane'));
    const list = el('div', 'grid shoplist');
    list.style.gridTemplateColumns = 'repeat(4, 1fr)';
    const goods =
      npc.role === 'shop'
        ? ['hp', 'mp', 'tp'].map((k) => ({ it: potion(k), price: POTIONS[k].value }))
        : g.smithStock.map((it) => ({ it, price: value(it) * 3 }));
    const base = score(P);
    for (const { it, price } of goods) {
      const c = this.itemCell(it, base);
      c.append(el('span', null, `${price} lượng`));
      c.onclick = () => g.buy(it, price, npc.role !== 'shop');
      this.hoverItem(c, it, () => `Bấm để mua: ${price} lượng`, !it.potion, price);
      list.append(c);
    }
    box.append(list);
    // linh thú: bán ở cả khách điếm lẫn thợ rèn
    if ((g.petStock || []).length) {
      box.append(el('h3', null, 'Linh thú'));
      const pl = el('div', 'grid shoplist');
      pl.style.gridTemplateColumns = 'repeat(4, 1fr)';
      for (const it of g.petStock) {
        const price = value(it) * 3,
          c = this.itemCell(it, base);
        c.append(el('span', null, `${price} lượng`));
        c.onclick = () => g.buy(it, price, false);
        this.hoverItem(c, it, () => `Bấm để mua: ${price} lượng`, false, price);
        pl.append(c);
      }
      box.append(pl);
    }
    // bán hết linh thú đang nằm trong hành trang (con đang mang theo không tính, món khóa 🔒 giữ lại)
    const np = P.inv.filter((x) => x && x.pet && !x.lock).length;
    if (np) {
      const sp = el('button', 'btn', `Bán hết linh thú trong hành trang (${np})`);
      sp.onclick = () => g.sellPets();
      box.append(sp);
    }
    if (npc.role === 'shop') {
      const r = el('div', 'toggles');
      for (const k of ['hp', 'mp']) {
        for (const n of [10, 50]) {
          const b = el('button', 'tg', `Mua ${n} ${POTIONS[k].icon} (${POTIONS[k].value * n})`);
          b.onclick = () => {
            for (let q = 0; q < n && P.gold >= POTIONS[k].value; q++)
              g.buy(potion(k), POTIONS[k].value);
          };
          r.append(b);
        }
      }
      box.append(r);
    }
    box.append(
      el(
        'p',
        'row2',
        `<span>Bấm đồ trong hành trang để bán</span><span class="cg">${P.gold} lượng</span>`,
      ),
    );
  }
  // thợ rèn: 2 thẻ Mua đồ / Cường hóa
  smithTabs(cur) {
    const tabs = el('div', 'toggles');
    for (const [k, t] of [
      ['shopPane', 'Mua đồ'],
      ['forgePane', 'Cường hóa'],
      ['gemPane', 'Khảm ngọc'],
    ]) {
      const b = el('button', 'tg' + (k === cur ? ' on' : ''), t);
      b.onclick = () => {
        this.open.R = k;
        this.open.L = 'inv';
        this.untip();
        this.render();
      };
      tabs.append(b);
    }
    return tabs;
  }
  pickForge(slot) {
    this.forgeSlot = slot;
    this.untip();
    this.render();
  }
  // lò rèn: cường hóa theo ô trang bị (thay đồ mới vẫn giữ cấp +)
  forgePane(box) {
    const g = this.g,
      P = g.player;
    box.append(el('h3', null, this.shopNpc ? this.shopNpc.name : 'Thợ rèn'));
    box.append(this.smithTabs('forgePane'));
    // 10 ô, bấm để chọn
    const grid = el('div', 'fslots');
    for (const s of FORGE_SLOTS) {
      const n = plusOf(P, s),
        c = el(
          'button',
          'fslot' + (this.forgeSlot === s ? ' on' : ''),
          `<span>${SLOTS[s]}</span><b class="${n >= 10 ? 'c3' : n >= 7 ? 'c2' : n ? 'cg' : 'dim'}">+${n}</b>`,
        );
      c.onclick = () => this.pickForge(s);
      grid.append(c);
    }
    box.append(grid);
    // cường hóa tất cả
    const S = g.auto.set,
      to = S.forgeTo || 10,
      all = el('div', 'row2 fall'),
      dn = el('button', 'tg', '−'),
      up = el('button', 'tg', '+'),
      go = el('button', 'tg on', `Cường hóa tất cả lên +${to}`);
    dn.onclick = () => ((S.forgeTo = Math.max(1, to - 1)), g.save(), this.render());
    up.onclick = () => ((S.forgeTo = Math.min(MAX_PLUS, to + 1)), g.save(), this.render());
    go.onclick = () => g.forgeAll(to);
    all.append(dn, go, up);
    box.append(all);
    const af = el(
      'button',
      'tg' + (S.autoForge ? ' on' : ''),
      `Treo máy về thành tự cường hóa tới +${to}: ${S.autoForge ? 'Bật' : 'Tắt'}`,
    );
    af.onclick = () => ((S.autoForge = !S.autoForge), g.save(), this.render());
    box.append(af);
    const s = this.forgeSlot;
    if (!s) {
      box.append(
        el(
          'p',
          'offl',
          'Chọn một ô để cường hóa (hoặc bấm vào ô trang bị bên trái). Cấp cường hóa thuộc về ô, thay đồ mới vẫn giữ nguyên.',
        ),
      );
    } else if (!canForge(P, s)) {
      box.append(el('p', 'offl', `Ô ${SLOTS[s]} đã đạt +${MAX_PLUS}, không thể cường hóa thêm.`));
    } else {
      const n = plusOf(P, s),
        c = cost(P, s),
        it = P.equip[s],
        jew = s === 'amulet' || s === 'ring' || s === 'ring2',
        what = s === 'weapon' ? 'Sát thương binh khí' : jew ? 'Các dòng chỉ số' : 'Phòng thủ';
      box.append(
        el(
          'div',
          'fname',
          `Ô ${SLOTS[s]} +${n}${it ? ` · <span class="c${it.rarity}">${it.name}</span>` : ' · (đang trống)'}`,
        ),
      );
      const pct = (k) => (jew ? plusBonus(k) / 2 : plusBonus(k));
      box.append(
        el(
          'div',
          'row2',
          `<span>${what} +${pct(n)}%</span><span class="cg">→ +${pct(n + 1)}%</span>`,
        ),
      );
      box.append(
        el('div', 'row2', `<span>Tỉ lệ thành công</span><span class="cg">${RATE[n]}%</span>`),
      );
      box.append(
        el(
          'div',
          'row2',
          `<span>Huyền Thiết</span><span class="${P.mat >= c.mat ? 'cg' : 'bad'}">${P.mat || 0} / ${c.mat}</span>`,
        ),
      );
      box.append(
        el(
          'div',
          'row2',
          `<span>Bạc</span><span class="${P.gold >= c.gold ? 'cg' : 'bad'}">${P.gold} / ${c.gold} lượng</span>`,
        ),
      );
      box.append(
        el(
          'div',
          'hint',
          n >= DROP_FROM
            ? `Thất bại sẽ tụt xuống +${n - 1}.`
            : `Dưới +${DROP_FROM}: thất bại chỉ mất nguyên liệu, không tụt cấp.`,
        ),
      );
      const b = el('button', 'bigbtn', `Cường hóa lên +${n + 1}`);
      b.disabled = (P.mat || 0) < c.mat || P.gold < c.gold;
      b.onclick = () => g.forge(s);
      box.append(b);
    }
    box.append(
      el(
        'div',
        'hint',
        'Huyền Thiết rơi từ quái (tinh anh, thủ lĩnh rơi nhiều hơn), tự nhặt như bạc. Cường hóa theo ô: thay món mới vào ô vẫn giữ nguyên cấp +.',
      ),
    );
  }
  // khảm ngọc: lỗ trên món đồ đang mặc (1–4 lỗ), túi ngọc, ghép 3 → 1
  gemPane(box) {
    const g = this.g,
      P = g.player,
      S = g.auto.set;
    box.append(el('h3', null, this.shopNpc ? this.shopNpc.name : 'Thợ rèn'));
    box.append(this.smithTabs('gemPane'));
    if (!g.atSmith())
      box.append(
        el(
          'p',
          'offl',
          '⚠ Đang ở xa Thợ rèn: chỉ xem được, muốn khảm / ghép ngọc hãy đến Thợ rèn.',
        ),
      );
    const grid = el('div', 'fslots');
    for (const s of GEM_SLOTS) {
      const h = holesOf(P, s),
        dots = h
          .map((id) =>
            id ? `<i class="gh" style="background:${gemCss(id)}"></i>` : '<i class="gh"></i>',
          )
          .join(''),
        c = el(
          'button',
          'fslot' + (this.forgeSlot === s ? ' on' : ''),
          `<span>${SLOTS[s]}</span><b class="gholes">${P.equip[s] ? dots || '<small class="dim">0 lỗ</small>' : '<small class="dim">trống</small>'}</b>`,
        );
      c.onclick = () => this.pickForge(s);
      grid.append(c);
    }
    box.append(grid);
    const tools = el('div', 'row2 fall'),
      best = el('button', 'tg on', 'Khảm tốt nhất'),
      mall = el('button', 'tg', 'Ghép tất cả');
    best.onclick = () => g.gemBest();
    mall.onclick = () => g.mergeAllGems();
    tools.append(best, mall);
    box.append(tools);
    const autos = el('div', 'row2 fall');
    for (const [k, t] of [
      ['autoMergeGem', 'Tự ghép ngọc'],
      ['autoGem', 'Tự khảm + phân phối ngọc'],
    ]) {
      const b = el(
        'button',
        'tg' + (S[k] !== false ? ' on' : ''),
        `${t}: ${S[k] !== false ? 'Bật' : 'Tắt'}`,
      );
      b.onclick = () => {
        S[k] = S[k] === false;
        g.gemSig = null; // (bật lên thì làm ngay)
        g.gemT = 0;
        g.save();
        this.render();
      };
      autos.append(b);
    }
    box.append(autos);
    // ô đang chọn: 4 lỗ
    const s = this.forgeSlot;
    if (!s || !GEM_SLOTS.includes(s)) {
      box.append(
        el(
          'p',
          'offl',
          'Chọn một ô (hoặc bấm vào ô trang bị bên trái) để khảm ngọc vào món đồ đang mặc ở ô đó.',
        ),
      );
    } else {
      const h = holesOf(P, s),
        it = P.equip[s];
      box.append(
        el(
          'div',
          'fname',
          it
            ? `<span class="c${it.rarity}">${it.name}</span> · ${h.length} lỗ ngọc`
            : `Ô ${SLOTS[s]} đang trống`,
        ),
      );
      if (this.gemHole == null || this.gemHole >= h.length)
        this.gemHole = Math.max(
          0,
          h.findIndex((x) => !x),
        );
      h.forEach((id, i) => {
        const row = el(
          'div',
          'row2 ghole' + (this.gemHole === i ? ' on' : ''),
          id
            ? `<span>Lỗ ${i + 1}: <b style="color:${gemCss(id)}">${gemName(id)}</b></span><span class="cg">${gemText(id)}</span>`
            : `<span>Lỗ ${i + 1}: trống</span><span class="dim">chọn ngọc bên dưới</span>`,
        );
        row.onclick = () => ((this.gemHole = i), this.render());
        if (id) {
          const x = el('button', 'tg', 'Tháo');
          x.onclick = (e) => (e.stopPropagation(), g.unsocketGem(s, i));
          row.append(x);
        }
        box.append(row);
      });
    }
    // túi ngọc
    box.append(el('div', 'fname', `Túi ngọc (${gemCount(P)} viên)`));
    const bag = el('div', 'gbag');
    let any = false;
    for (const k of GEM_KINDS)
      for (let lv = GEM_MAX; lv >= 1; lv--) {
        const id = gemId(k, lv),
          c = P.gems?.[id] || 0;
        if (!c) continue;
        any = true;
        const row = el(
          'div',
          'row2 gitem',
          `<span><b style="color:${gemCss(id)}">◆ ${gemName(id)}</b> ×${c}<br><small class="cg">${gemText(id)}</small></span>`,
        );
        const canPut = s && GEM_SLOTS.includes(s) && (this.gemHole ?? 0) < holesOf(P, s).length;
        const put = el('button', 'tg on', 'Khảm');
        put.disabled = !canPut;
        put.onclick = () => g.socketGem(s, this.gemHole ?? 0, id);
        row.append(put);
        if (lv < GEM_MAX) {
          const m = el('button', 'tg', `Ghép 3→1 (${mergeCost(lv)} lượng)`);
          m.disabled = c < 3 || P.gold < mergeCost(lv);
          m.onclick = () => g.mergeGem(id);
          row.append(m);
        }
        bag.append(row);
      }
    if (!any)
      bag.append(
        el('p', 'offl', 'Chưa có ngọc. Ngọc rơi từ quái (tinh anh, thủ lĩnh, rương dễ ra hơn).'),
      );
    box.append(bag);
    box.append(
      el(
        'div',
        'hint',
        'Chỉ khảm, tháo và ghép ngọc được ở Thợ rèn. Đồ rơi ra có 1–4 lỗ ngọc rỗng (thủ lĩnh, tinh anh dễ ra nhiều lỗ). Bán hay vứt đồ thì ngọc trên đó tự về túi ngọc. Tự ghép chừa lại bạc mua thuốc; tự khảm chuyển ngọc từ đồ cũ sang đồ mới. Treo máy về thành tiếp tế sẽ tự ghé Thợ rèn nếu có ngọc cần ghép / khảm.',
      ),
    );
  }
  // túi ngọc trong Hành trang: lưới theo loại (hàng) × cấp (cột), rê chuột xem chỉ số; bấm → mở Khảm ngọc nếu ở Thợ rèn
  gemBag(P) {
    const g = this.g,
      wrap = el('div', 'gemgrid');
    wrap.append(el('div', 'gh0', ''));
    for (let lv = 1; lv <= GEM_MAX; lv++) wrap.append(el('div', 'gh0', `Cấp ${lv}`));
    for (const k of GEM_KINDS) {
      wrap.append(el('div', 'gk', `<b style="color:${gemCss(gemId(k, 1))}">◆</b> ${GEMS[k].name}`));
      for (let lv = 1; lv <= GEM_MAX; lv++) {
        const id = gemId(k, lv),
          n = P.gems?.[id] || 0,
          c = el(
            'div',
            'cell gc' + (n ? '' : ' empty'),
            n ? `<b style="color:${gemCss(id)}">◆</b><i class="cnt">×${n}</i>` : '',
          );
        if (n) {
          const show = () =>
            this.tip(
              `<div class="tn" style="color:${gemCss(id)}">${gemName(id)}</div><div class="af">${gemText(id)}</div><div>Đang có ${n} viên</div>` +
                (lv < GEM_MAX
                  ? `<div class="hint">Ghép 3 → 1 cấp ${lv + 1}: ${mergeCost(lv)} lượng</div>`
                  : '') +
                `<div class="hint">${g.atSmith() ? 'Bấm để mở Khảm ngọc' : 'Khảm / ghép ở Thợ rèn'}</div>`,
            );
          c.onmouseenter = show;
          c.onmouseleave = () => this.untip();
          c.onclick = () => {
            if (g.touch && this.armed !== c) return ((this.armed = c), show());
            this.armed = null;
            if (g.atSmith()) {
              this.open.R = 'gemPane';
              this.untip();
              this.render();
            } else show();
          };
        }
        wrap.append(c);
      }
    }
    // ngọc đang khảm trên đồ mặc (đếm theo loại)
    const on = {};
    for (const it of Object.values(P.equip))
      for (const id of it?.holes || []) if (id) on[id] = (on[id] || 0) + 1;
    const ks = Object.keys(on);
    const foot = el(
      'div',
      'hint',
      (ks.length
        ? 'Đang khảm trên người: ' +
          ks
            .map((id) => `<b style="color:${gemCss(id)}">${gemName(id)}</b> ×${on[id]}`)
            .join(', ') +
          '<br>'
        : '') +
        (gemCount(P)
          ? 'Khảm và ghép ngọc ở Thợ rèn (thẻ Khảm ngọc).'
          : 'Chưa có ngọc. Ngọc rơi từ quái (tinh anh, thủ lĩnh, rương dễ ra hơn).'),
    );
    const box = el('div');
    box.append(wrap, foot);
    return box;
  }
  // chuyển sinh: dòng điều kiện + nút (bấm 2 lần mới thực hiện)
  rebirthBox(box) {
    const P = this.g.player,
      n = P.rebirth || 0,
      k = P.kiep || 0,
      pw = rbPower(P);
    const wrap = el('div', 'rb');
    const kiepNow = n >= REBIRTH.MAX;
    if (kiepNow && k >= KIEP.MAX) {
      wrap.append(
        el(
          'div',
          'hint',
          `Đã chuyển kiếp tối đa ${KIEP.MAX} lần và chuyển sinh ${REBIRTH.MAX} lần.`,
        ),
      );
      box.append(wrap);
      return;
    }
    const lv = kiepNow ? KIEP.LEVEL : reqLevel(n),
      gold = kiepNow ? kiepGold(k) : reqGold(n),
      c = kiepNow ? canKiep(P) : canRebirth(P);
    wrap.append(
      el(
        'div',
        'row2',
        `<span>${kiepNow ? `<b class="c4">Chuyển kiếp lần ${k + 1}</b>` : `Chuyển sinh lần ${n + 1}/${REBIRTH.MAX}`}</span><span><span class="${P.level >= lv ? 'cg' : 'bad'}">Cấp ${lv}</span> · <span class="${P.gold >= gold ? 'cg' : 'bad'}">${fmt(gold)} lượng</span></span>`,
      ),
    );
    wrap.append(
      el(
        'div',
        'hint',
        (kiepNow
          ? `Đã đủ ${REBIRTH.MAX} lần chuyển sinh. Chuyển kiếp: số lần chuyển sinh về 0 để chuyển sinh lại từ đầu, về cấp 1; mỗi kiếp tính bằng ${KIEP.POWER} lần chuyển sinh (+${KIEP.POWER * REBIRTH.BONUS_POINTS} điểm tiềm năng, +${KIEP.POWER * REBIRTH.DMG}% sát thương, +${KIEP.POWER * REBIRTH.LIFE}% sinh lực).`
          : `Về cấp 1, trả lại điểm tiềm năng để cộng lại. Giữ đồ, bạc, võ học. Mỗi lần: +${REBIRTH.BONUS_POINTS} điểm tiềm năng, +${REBIRTH.DMG}% sát thương, +${REBIRTH.LIFE}% sinh lực, +1% tốc đánh và +1% giảm hồi chiêu (vượt giới hạn), +2 điểm võ học.`) +
          ' Chọn lại lộ tuyến; nội công mạnh nhất của lộ cũ được giữ làm "ký ức tiền kiếp" (nửa tầng).' +
          ' Sau khi về cấp 1: võ học tạm khóa tới khi đủ cấp yêu cầu, không vào được bản đồ cấp cao hơn mình.' +
          (pw
            ? ` Hiện có: +${pw * REBIRTH.DMG}% sát thương, +${pw * REBIRTH.LIFE}% sinh lực.`
            : ''),
      ),
    );
    // tự chuyển sinh khi treo máy (cùng cài đặt với bảng Treo máy)
    const A = this.g.auto.set,
      tb = el(
        'button',
        'tg' + (A.autoRebirth ? ' on' : ''),
        'Tự chuyển sinh / chuyển kiếp khi treo máy: ' + (A.autoRebirth ? 'Bật' : 'Tắt'),
      );
    tb.onclick = () => {
      A.autoRebirth = !A.autoRebirth;
      this.g.save();
      this.render();
    };
    wrap.append(tb);
    if (c.ok) {
      const name = kiepNow ? 'Chuyển kiếp' : 'Chuyển sinh';
      const b = el(
        'button',
        'bigbtn',
        this.rbArm ? `Bấm lần nữa để xác nhận ${name.toLowerCase()}` : name,
      );
      b.onclick = () => {
        if (!this.rbArm) {
          this.rbArm = true;
          this.render();
          return;
        }
        this.rbArm = false;
        kiepNow ? this.g.kiep() : this.g.rebirth();
      };
      wrap.append(b);
    }
    box.append(wrap);
  }
  // ---------------------------------------------------------------- lưu mạng
  // mở game: bản trên máy và bản trên mạng đều có tiến độ mới → người chơi chọn
  askSync(box, local, remote, onStart) {
    const R = remote.data,
      ago = (t) => (t ? fmtDur(Math.max(1, (Date.now() - t) / 60000)) + ' trước' : '?'),
      line = (s) =>
        `${s.name} · ${CLASSES[s.cls]?.name || ''} · ${rbText(s) ? rbText(s) + ' · ' : ''}Cấp ${s.level} · ${fmt(s.gold || 0)} lượng`;
    box.append(el('p', 'sync-q', 'Có 2 bản lưu khác nhau. Ngươi muốn chơi tiếp bản nào?'));
    const a = el('button', 'sync-opt', `<b>Bản trên mạng</b> (lưu ${ago(R.at)})<br>${line(R)}`);
    a.onclick = () => this.g.useRemote(R, remote.rev);
    const b = el(
      'button',
      'sync-opt',
      `<b>Bản trên máy này</b> (lưu ${ago(local.at)})<br>${line(local)}`,
    );
    b.onclick = () => {
      this.g.cloud.keepLocal(remote.rev);
      onStart(local);
    };
    box.append(a, b);
    box.append(el('p', 'hint', 'Bản không chọn sẽ bị thay thế.'));
  }
  cloudState() {
    const C = this.g.cloud,
      b = document.getElementById('cloudbtn');
    if (b) {
      b.classList.toggle('dot', ['conflict', 'error', 'moved'].includes(C.status));
    }
    if (this.open.R === 'cloudPane') this.render();
  }
  cloudPane(box) {
    const g = this.g,
      C = g.cloud;
    box.append(el('h3', null, 'Lưu mạng'));
    const st = {
      idle: 'Chưa đồng bộ',
      saving: 'Đang lưu…',
      ok: 'Đã lưu lên mạng',
      error: 'Lỗi mạng, sẽ thử lại',
      conflict: 'Máy khác vừa lưu bản mới hơn',
      moved: 'Nhân vật đã chuyển sang máy khác',
      off: 'Chưa bật',
    }[C.status];
    box.append(
      el(
        'div',
        'row2',
        `<span>Trạng thái</span><span class="${C.status === 'ok' ? 'cg' : C.status === 'saving' || C.status === 'idle' ? '' : 'bad'}">${st}</span>`,
      ),
    );
    if (C.lastOk)
      box.append(
        el(
          'div',
          'row2',
          `<span>Lần lưu cuối</span><span>${new Date(C.lastOk).toLocaleTimeString('vi-VN')}</span>`,
        ),
      );
    if (C.status === 'error' && C.error) box.append(el('div', 'hint', C.error));
    if (C.status === 'moved') {
      box.append(
        el(
          'p',
          'offl',
          'Nhân vật này đã được chuyển sang máy khác bằng mã. Máy này không còn lưu lên mạng nữa. Muốn lấy lại, hãy tạo mã ở máy kia rồi nhập ở đây.',
        ),
      );
    }
    if (C.conflict) {
      const R = C.conflict.data;
      box.append(
        el(
          'p',
          'offl',
          `Trên mạng có bản từ máy khác: <b>${R.name}</b> · ${rbText(R) ? rbText(R) + ' · ' : ''}Cấp ${R.level}. Chọn một bản, bản kia sẽ bị thay thế.`,
        ),
      );
      const a = el('button', 'bigbtn', 'Dùng bản trên mạng');
      a.onclick = () => g.useRemote(R, C.conflict.rev);
      const b = el('button', 'tg', 'Giữ bản máy này (ghi đè bản mạng)');
      b.onclick = () => {
        g.save();
        C.push(true);
      };
      box.append(a, b);
      return;
    }
    const now = el('button', 'tg', 'Lưu lên mạng ngay');
    now.onclick = () => {
      g.save();
      C.lastPush = 0;
      C.push();
    };
    box.append(now);
    box.append(el('h3', null, 'Chuyển sang máy khác'));
    box.append(
      el(
        'div',
        'hint',
        'Ở máy đang chơi: bấm Tạo mã. Ở máy mới: mở game, bấm ☁️, nhập mã. Mã dùng 1 lần, hết hạn sau 15 phút.',
      ),
    );
    if (this.code && this.code.until > Date.now())
      box.append(el('div', 'code', this.code.code.replace(/(.{4})/, '$1 ')));
    const mk = el('button', 'tg', 'Tạo mã');
    mk.onclick = async () => {
      mk.disabled = true;
      g.save();
      mk.textContent = 'Đang lưu lên mạng…';
      if (!(await C.flush()) && C.status !== 'ok') {
        g.say('Chưa lưu lên mạng được, thử lại sau');
        return this.render();
      }
      try {
        const r = await C.makeCode();
        this.code = { code: r.code, until: Date.now() + r.expires_in * 1000 };
      } catch (e) {
        g.say('Không tạo được mã: ' + e.message);
      }
      this.render();
    };
    box.append(mk);
    const row = el('div', 'coderow'),
      inp = el('input');
    inp.placeholder = 'Nhập mã từ máy khác';
    inp.maxLength = 10;
    inp.autocapitalize = 'characters';
    const go = el('button', 'tg', this.claimArm ? 'Bấm lần nữa: thay nhân vật máy này' : 'Nhận');
    go.onclick = async () => {
      const code = inp.value.replace(/\s/g, '');
      if (code.length < 8) return g.say('Mã gồm 8 ký tự');
      if (!this.claimArm) {
        this.claimArm = code;
        this.render();
        return;
      }
      this.claimArm = null;
      try {
        const r = await C.claimCode(code);
        if (!r.ok) return g.say(r.error || 'Mã không đúng');
        g.useRemote(r.data, r.rev);
      } catch (e) {
        g.say('Lỗi: ' + e.message);
      }
    };
    if (this.claimArm) inp.value = this.claimArm;
    row.append(inp, go);
    box.append(row);
    box.append(
      el('div', 'hint', 'Nhận mã sẽ thay nhân vật đang có ở máy này bằng nhân vật từ máy kia.'),
    );
  }
  // bảng xếp hạng người chơi thật (lấy từ máy chủ)
  worldRank(box) {
    const C = this.g.cloud,
      kind = this.wrKind || 'level';
    const tabs = el('div', 'toggles');
    for (const [k, t] of [
      ['level', 'Cấp & chuyển sinh'],
      ['rep', 'Danh vọng'],
    ]) {
      const b = el('button', 'tg' + (k === kind ? ' on' : ''), t);
      b.onclick = () => {
        this.wrKind = k;
        this.wr = null;
        this.render();
      };
      tabs.append(b);
    }
    box.append(tabs);
    const t = el('div', 'ranks');
    box.append(t);
    const draw = (r) => {
      t.innerHTML = '';
      if (!r) return (t.textContent = 'Đang tải…');
      if (r.err) return (t.textContent = 'Không tải được: ' + r.err);
      if (!r.top.length) return (t.textContent = 'Chưa có ai trên bảng.');
      for (const x of r.top)
        t.append(
          el(
            'div',
            'rk' + (x.me ? ' me' : ''),
            `<span>${x.rank}</span><span>${esc(x.name)}</span><span>${CLASSES[x.cls]?.name || ''}</span><span>${rbText(x) ? rbText(x) + ' · ' : ''}Cấp ${x.level}</span><span>${x.rep}</span>`,
          ),
        );
      if (r.me && !r.top.some((x) => x.me))
        t.append(
          el(
            'div',
            'rk me',
            `<span>${r.me.rank}</span><span>${esc(r.me.name)} (ngươi)</span><span></span><span>Cấp ${r.me.level}</span><span>${r.me.rep}</span>`,
          ),
        );
      t.append(el('div', 'hint', `${r.total} người chơi · cập nhật mỗi lần lưu mạng`));
    };
    if (this.wr && this.wr.kind === kind && Date.now() - this.wr.t < 30000) return draw(this.wr.r);
    draw(null);
    C.top(kind)
      .then((r) => (this.wr = { kind, t: Date.now(), r }))
      .catch((e) => (this.wr = { kind, t: Date.now() - 25000, r: { err: e.message } }))
      .finally(() => draw(this.wr.r));
  }
  dailyDot(on = this.g.daily?.ready()) {
    document.getElementById('dailybtn')?.classList.toggle('dot', !!on);
  }
  // nhiệm vụ ngày
  dailyPane(box) {
    const D = this.g.daily;
    if (D.day !== today()) D.reset();
    box.append(el('h3', null, 'Nhiệm vụ ngày'));
    const R = D.reward();
    box.append(
      el(
        'p',
        'hint',
        `Mỗi việc: +${fmt(R.xp)} kinh nghiệm, +${fmt(R.gold)} lượng, +${R.mat} Huyền Thiết. Làm mới lúc nửa đêm.`,
      ),
    );
    D.list.forEach((q, i) => {
      const row = el('div', 'dq' + (q.done ? ' done' : ''));
      row.append(
        el(
          'div',
          'dqt',
          `<span>${D.label(q)}</span><span class="${q.n >= q.goal ? 'cg' : ''}">${fmt(q.n)} / ${fmt(q.goal)}</span>`,
        ),
      );
      const bar = el('div', 'dqbar');
      bar.append(el('i'));
      bar.firstChild.style.width = Math.min(100, (q.n / q.goal) * 100) + '%';
      row.append(bar);
      const b = el(
        'button',
        'tg' + (q.n >= q.goal && !q.done ? ' on' : ''),
        q.done ? 'Đã nhận' : 'Nhận',
      );
      b.disabled = q.done || q.n < q.goal;
      b.onclick = () => {
        D.claim(i);
        this.dailyDot();
        this.render();
      };
      row.append(b);
      box.append(row);
    });
    const B = D.bonusReward(),
      bb = el(
        'button',
        'bigbtn',
        D.bonus
          ? 'Đã nhận thưởng hoàn thành hôm nay'
          : `Xong cả 4 việc: +${fmt(B.xp)} KN, +${fmt(B.gold)} lượng, +${B.mat} Huyền Thiết`,
      );
    bb.disabled = !D.canBonus();
    bb.onclick = () => {
      D.claimBonus();
      this.dailyDot();
      this.render();
    };
    box.append(bb);
  }
  // thưởng khi vắng mặt: hiện lúc vào lại game
  offlinePane(box) {
    const O = this.g.offline,
      R = O.pending;
    box.append(el('h3', null, 'Bế quan tu luyện'));
    if (!R) {
      box.append(el('p', null, 'Không có phần thưởng nào đang chờ.'));
      return;
    }
    box.append(
      el(
        'p',
        'offl',
        `Ngươi rời giang hồ <b>${fmtDur(R.gapMin)}</b>. Trong lúc ấy vẫn bế quan tu luyện${
          R.capped ? ` (tối đa tính ${OFFLINE.CAP_H} giờ)` : ''
        }:`,
      ),
    );
    box.append(el('div', 'row2', `<span>Kinh nghiệm</span><span class="cg">+${fmt(R.xp)}</span>`));
    box.append(el('div', 'row2', `<span>Bạc</span><span class="cg">+${fmt(R.gold)} lượng</span>`));
    box.append(
      el(
        'div',
        'hint',
        `Được ${Math.round(OFFLINE.SHARE * 100)}% so với treo máy thật${
          R.guess
            ? ' (chưa treo máy lần nào nên tính theo mức ước lượng)'
            : ', tính theo tốc độ treo máy gần nhất'
        }.`,
      ),
    );
    const b = el('button', 'bigbtn', 'Nhận thưởng');
    b.onclick = () => {
      O.claim();
      this.close('R');
    };
    box.append(b);
  }
  talkPane(box) {
    const n = this.talkNpc;
    box.append(el('h3', null, n.name));
    const lines = n.def.lines || ['……'];
    const p = el('p', null, lines[this.talkI % lines.length]);
    p.style.lineHeight = '2';
    p.style.color = '#d8ccb4';
    box.append(p);
    const b = el('button', 'btn', 'Nói chuyện tiếp');
    b.onclick = () => {
      this.talkI++;
      this.render();
    };
    box.append(b);
  }
  stashPane(box) {
    const g = this.g,
      P = g.player;
    box.append(el('h3', null, 'Kho'));
    const grid = el('div', 'grid stash'),
      base = score(P);
    P.stash.forEach((it, j) => {
      const c = this.itemCell(it, base);
      if (it) {
        c.onclick = () => g.fromStash(j);
        this.hoverItem(c, it, () => 'Bấm để lấy về hành trang', true);
      }
      grid.append(c);
    });
    box.append(grid);
    const b = el('button', 'btn', 'Cất hết trang bị Vàng, Hoàng kim trong hành trang');
    b.onclick = () => {
      const n = g.stashRare();
      g.say(`Cất vào ${n} món`);
    };
    box.append(b);
    const bt = el('button', 'btn', 'Lấy hết đồ trong kho ra hành trang');
    bt.disabled = !P.stash.some(Boolean);
    bt.onclick = () => g.takeAllStash();
    box.append(bt);
    box.append(
      el(
        'div',
        'gold',
        `Kho ${P.stash.filter(Boolean).length} / ${P.stash.length} · Bấm đồ trong hành trang để cất vào`,
      ),
    );
  }
  stash() {
    this.open.R = 'stashPane';
    this.open.L = 'inv';
    this.render();
  }
  shop(npc) {
    this.shopNpc = npc;
    this.open.R = 'shopPane';
    this.open.L = 'inv';
    this.render();
  }
  talk(npc) {
    this.talkNpc = npc;
    this.talkI = 0;
    this.open.R = 'talkPane';
    this.render();
  }
  // the auto-play settings: on/off, range, potions, skills, what to pick up, the trip home
  autoPane(box) {
    const A = this.g.auto,
      S = A.set,
      P = this.g.player;
    box.append(el('h3', null, 'Treo máy'));
    const go = el(
      'button',
      'bigbtn' + (A.on ? ' on' : ''),
      A.on ? 'Dừng treo máy (Z)' : 'Bắt đầu treo máy (Z)',
    );
    go.onclick = () => {
      A.toggle();
      this.render();
    };
    box.append(go);
    const row = (title, opts, cur, set) => {
      box.append(el('h4', null, title));
      const r = el('div', 'toggles');
      for (const [v, t] of opts) {
        const b = el('button', 'tg' + (v === cur ? ' on' : ''), t);
        b.onclick = () => {
          set(v);
          this.g.save();
          this.render();
        };
        r.append(b);
      }
      box.append(r);
    };
    const flags = (title, list) => {
      box.append(el('h4', null, title));
      const r = el('div', 'toggles');
      for (const [get, setv, t] of list) {
        const b = el('button', 'tg' + (get() ? ' on' : ''), t);
        b.onclick = () => {
          setv(!get());
          this.g.save();
          this.render();
        };
        r.append(b);
      }
      box.append(r);
    };
    row(
      'Phạm vi treo máy (tính từ chỗ bắt đầu)',
      [
        [15, 'Nhỏ'],
        [28, 'Vừa'],
        [45, 'Lớn'],
        [80, 'Cả bản đồ'],
      ],
      S.range,
      (v) => (S.range = v),
    );
    row(
      'Dọn xong bản đồ thì',
      [
        [0, 'Dừng lại'],
        [1, 'Đi nơi kế (không cao hơn cấp ta)'],
      ],
      S.travel ? 1 : 0,
      (v) => {
        S.travel = v > 0;
        if (v) S.gap = v;
      },
    );
    row(
      'Đủ cấp thì tự dịch chuyển tới bản đồ cao hơn (thành hoặc hầm)',
      [
        [-1, 'Tắt'],
        [0, 'Đủ cấp là đi'],
        [3, 'Hơn 3 cấp mới đi'],
        [5, 'Hơn 5 cấp mới đi'],
      ],
      S.climb ?? -1,
      (v) => (S.climb = v),
    );
    row(
      'Sinh lực dưới mức này thì uống Kim Sang Dược',
      [
        [30, '30%'],
        [45, '45%'],
        [60, '60%'],
        [75, '75%'],
      ],
      S.hp,
      (v) => (S.hp = v),
    );
    row(
      'Nội lực dưới mức này thì uống Hồi Khí Đan',
      [
        [0, 'Không uống'],
        [25, '25%'],
        [40, '40%'],
        [60, '60%'],
      ],
      S.mp,
      (v) => (S.mp = v),
    );
    row(
      'Kiểu đánh',
      [
        ['all', 'Dồn chiêu'],
        ['mid', 'Cân bằng'],
        ['save', 'Tiết kiệm nội lực'],
      ],
      S.style || 'all',
      (v) => (S.style = v),
    );
    flags('Võ học chưa gắn lên thanh', [
      [() => S.extra !== false, (v) => (S.extra = v), 'Tự dùng cả võ học đã học mà chưa gắn'],
    ]);
    flags(
      'Dùng võ học trên thanh kỹ năng',
      P.bar.map((id, i) => [
        () => S.skills[i] !== false,
        (v) => (S.skills[i] = v),
        `${KEYS[i]} · ${id ? skillDef(P.cls, id).name : '(trống)'}`,
      ]),
    );
    flags(
      'Nhặt những gì',
      [
        ['gold', 'Bạc'],
        ['potion', 'Thuốc'],
        ['r0', 'Trắng'],
        ['r1', 'Lam'],
        ['r2', 'Vàng'],
        ['r3', 'Hoàng kim'],
        ['r4', 'Đồ bộ'],
      ]
        .map(([k, t]) => [() => S.loot[k], (v) => (S.loot[k] = v), t])
        .concat([
          [() => S.loot.pet !== false, (v) => (S.loot.pet = v), 'Linh thú'],
          [() => S.loot.gem !== false, (v) => (S.loot.gem = v), 'Ngọc'],
          [
            () => S.petFirst !== false,
            (v) => (S.petFirst = v),
            'Ưu tiên nhặt linh thú trước (bỏ đánh)',
          ],
        ]),
    );
    flags('Về thành tiếp tế', [
      [() => S.stash, (v) => (S.stash = v), 'Cất đồ Vàng/Hoàng kim/Bộ vào kho'],
      [() => S.sellFull, (v) => (S.sellFull = v), 'Túi đầy thì về thành'],
      [() => S.refill, (v) => (S.refill = v), 'Hết thuốc đỏ thì về thành'],
      [() => S.sell.r0, (v) => (S.sell.r0 = v), 'Bán đồ Trắng'],
      [() => S.sell.r1, (v) => (S.sell.r1 = v), 'Bán đồ Lam'],
      [() => S.sell.worse, (v) => (S.sell.worse = v), 'Bán đồ ▼ yếu hơn (Trắng/Lam)'],
      [
        () => S.sell.worseAll,
        (v) => (S.sell.worseAll = v),
        'Bán mọi đồ ▼ yếu hơn (cả Vàng/Hoàng kim)',
      ],
      [() => S.sell.keepSet !== false, (v) => (S.sell.keepSet = v), 'Giữ lại đồ bộ (xanh lục)'],
      [() => S.sell.pet, (v) => (S.sell.pet = v), 'Bán linh thú trong hành trang'],
      [() => S.avoidBoss, (v) => (S.avoidBoss = v), 'Né thủ lĩnh và cao thủ'],
      [
        () => S.autoRebirth,
        (v) => (S.autoRebirth = v),
        'Đủ cấp và bạc thì tự chuyển sinh (về thành đầu cày lại)',
      ],
      [() => S.advance, (v) => (S.advance = v), 'Dọn xong thì tiến tới'],
    ]);
    box.append(
      el(
        'p',
        'row2',
        '<span>Về thành sẽ tốn 1 Hồi Thành Phù. Khi tiếp tế sẽ tự bán đồ, cất trang bị Vàng và Hoàng kim vào kho, mua thêm thuốc và phù, rồi đi cổng dịch chuyển về chỗ cũ tiếp tục. Đồ đã khóa 🔒 không bao giờ bị bán; Vàng/Hoàng kim chỉ bị bán khi bật "Bán mọi đồ yếu hơn"; đồ bộ được giữ khi bật "Giữ lại đồ bộ". Bấm đất để tự di chuyển là sẽ tắt treo máy.</span>',
      ),
    );
  }
  autoState(on) {
    document.getElementById('autobtn').classList.toggle('on', on);
    document.getElementById('autotag').hidden = !on;
    if (this.open.R === 'autoPane') this.render();
  }
  // ---------------------------------------------------------------- tooltips
  hoverItem(elem, it, hint, compare = false, price = null, slot = null) {
    if (!it) return;
    const show = () => {
      let cmp = hint();
      if (this.g.touch)
        cmp = cmp.replace(' · Shift+bấm để vứt bỏ', '').replace(/^Bấm để/, 'Chạm lần nữa để');
      const P = this.g.player;
      if (it.lock)
        cmp = `🔒 Đã khóa${it.lockWhy ? ' (' + it.lockWhy + ')' : ''}, không bị bán · ` + cmp;
      if (compare && !it.potion && !canWield(P.cls, it))
        cmp = `<span class="dn">Chỉ ${sectFor(it)} dùng được</span><br>` + cmp;
      else if (compare && !it.potion && P.equip[slotFor(P, it)] && P.equip[slotFor(P, it)] !== it)
        cmp += '<br>Đang mặc: ' + P.equip[slotFor(P, it)].name + '<br>' + diffText(P, it);
      this.tip(
        describe(it, {
          compare: cmp,
          price,
          equip: P.equip,
          plus: slot ? plusOf(P, slot) : 0,
          plvl: P.level,
        }),
      );
    };
    if (this.g.touch) {
      // điện thoại không có rê chuột: chạm lần 1 hiện thông tin, chạm lần 2 (cùng ô) mới mặc/bán/cất
      const act = elem.onclick;
      elem.onclick = (e) => {
        // đang ở thẻ Cường hóa: chọn đồ không mất gì → 1 chạm là chọn (bảng bên phải đã hiện chỉ số)
        if (this.open.R === 'forgePane' || this.open.R === 'gemPane') return act?.call(elem, e);
        if (this.armed === elem) {
          this.armed = null;
          this.untip();
          act?.call(elem, e);
          return;
        }
        this.armed = elem;
        this.tipAt(elem);
        show();
      };
      return;
    }
    elem.onmouseenter = show;
    elem.onmouseleave = () => this.untip();
  }
  // đặt tooltip theo vị trí ô vừa chạm (điện thoại không có toạ độ chuột)
  tipAt(elem) {
    const r = elem.getBoundingClientRect();
    this.tipSide = elem.closest('#panelL') ? 'L' : elem.closest('#panelR') ? 'R' : null;
    this.mx = r.left + r.width / 2;
    this.my = r.top;
    this.myB = r.bottom;
  }
  tip(html) {
    this.tipEl.innerHTML = html;
    this.tipEl.hidden = false;
    this.placeTip();
  }
  untip() {
    this.tipEl.hidden = true;
    this.armed = null;
  }
  placeTip() {
    const t = this.tipEl,
      w = t.offsetWidth,
      h = t.offsetHeight;
    // điện thoại: ô nằm trong bảng trái/phải → tooltip sang nửa màn hình bên kia, không che bảng
    if (this.g.touch && this.tipSide && this.armed) {
      const p = $('panel' + this.tipSide).getBoundingClientRect();
      const x = this.tipSide === 'L' ? p.right + 8 : p.left - w - 8;
      t.style.left = Math.min(innerWidth - w - 8, Math.max(8, x)) + 'px';
      t.style.top = Math.min(innerHeight - h - 8, Math.max(8, this.my - 20)) + 'px';
      return;
    }
    t.style.left = Math.min(innerWidth - w - 8, Math.max(8, this.mx - w / 2)) + 'px';
    let top = this.my - h - 16;
    // điện thoại: ô ở sát mép trên → đặt tooltip xuống dưới ô, không che chính ô đó
    if (top < 8 && this.g.touch && this.myB != null)
      top = Math.min(innerHeight - h - 8, this.myB + 8);
    t.style.top = Math.max(8, top) + 'px';
  }
  // ---------------------------------------------------------------- things over the world
  num(sx, sy, text, cls) {
    const d = el('div', 'num ' + (cls || ''), text);
    d.style.left = sx + 'px';
    d.style.top = sy + 'px';
    $('nums').append(d);
    setTimeout(() => d.remove(), 900);
  }
  // labels: item names on the ground (click to pick up), townsfolk, portals
  label(key, text, cls, onclick) {
    let d = this.labels.get(key);
    if (!d) {
      d = el('div', 'label ' + (cls || ''), text);
      if (onclick)
        d.onmousedown = (e) => {
          e.stopPropagation();
          e.preventDefault();
          onclick();
        };
      $('labels').append(d);
      this.labels.set(key, d);
    }
    return d;
  }
  unlabel(key) {
    const d = this.labels.get(key);
    if (d) {
      d.remove();
      this.labels.delete(key);
    }
  }
  clearLabels() {
    for (const d of this.labels.values()) d.remove();
    this.labels.clear();
  }
  target(e) {
    const t = $('target');
    if (!e) {
      t.hidden = true;
      return;
    }
    t.hidden = false;
    t.querySelector('.tname').innerHTML =
      `<span class="${e.boss ? 'c3' : e.champion ? 'c1' : 'c0'}">${e.name}</span>`;
    t.querySelector('.tbar b').style.width =
      (e.npc ? 100 : (100 * Math.max(0, e.life)) / e.maxLife) + '%';
    t.querySelector('.tbar').hidden = !!e.npc;
    t.querySelector('.taff').textContent =
      e.affixes && e.affixes.length
        ? e.affixes.map((k) => this.g.AFFIXES[k].name).join('・')
        : e.npc
          ? e.role === 'shop'
            ? 'Thuốc, phù và linh thú'
            : e.role === 'smith'
              ? 'Binh khí, giáp trụ và linh thú'
              : ''
          : '';
  }
  // bản đồ nhỏ góc trên phải: quanh người chơi bán kính 40 m, phần đã khám phá, quái (đỏ), thủ lĩnh (vàng), cửa ra (xanh)
  minimap() {
    const c = $('minimap'),
      g = this.g,
      Wd = g.world;
    c.hidden = !$('automap').hidden || $('hud').hidden;
    if (c.hidden || (this.mmT = (this.mmT || 0) + 1) % 4) return; // (vẽ mỗi 4 khung hình)
    if (!c.onclick) c.onclick = () => ($('automap').hidden = false);
    const x = c.getContext('2d'),
      N = c.width,
      R = 40,
      s = N / (R * 2),
      P = g.player.p,
      W = Wd.W,
      H = Wd.H,
      sw = Wd.seen,
      bl = Wd.block,
      px = Math.floor(P.x),
      pz = Math.floor(P.z);
    x.clearRect(0, 0, N, N);
    x.save();
    x.beginPath();
    x.arc(N / 2, N / 2, N / 2, 0, 7);
    x.clip();
    for (let dz = -R; dz < R; dz++)
      for (let dx = -R; dx < R; dx++) {
        const cx = px + dx,
          cz = pz + dz;
        if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
        const i = cz * W + cx;
        if (!sw[i]) continue;
        x.fillStyle = bl[i]
          ? 'rgba(150,120,80,.85)'
          : Wd.roadD[i] < Wd.def.roadWidth
            ? 'rgba(210,180,120,.45)'
            : 'rgba(90,70,45,.45)';
        x.fillRect((dx + R) * s, (dz + R) * s, s + 0.5, s + 0.5);
      }
    const at = (wx, wz) => [(wx - P.x + R) * s, (wz - P.z + R) * s],
      dot = (wx, wz, col, r) => {
        const [a, b] = at(wx, wz);
        if (a < 0 || b < 0 || a > N || b > N) return;
        x.fillStyle = col;
        x.beginPath();
        x.arc(a, b, r, 0, 7);
        x.fill();
      };
    const T = Wd.def.town;
    if (T) dot(T.at[0], T.at[1], '#e8c870', 4);
    for (const e of Wd.exits) dot(e.x, e.z, '#6ab0ff', 4);
    for (const ch of Wd.chests) if (!ch.opened) dot(ch.x, ch.z, '#d0a050', 2.5);
    for (const e of g.enemies)
      if (e.alive)
        dot(e.p.x, e.p.z, e.boss || e.hero != null ? '#ffd040' : '#e04030', e.boss ? 3.5 : 2);
    for (const a of g.allies || []) if (a.alive) dot(a.p.x, a.p.z, '#60e080', 2);
    x.restore();
    // người chơi: mũi tên theo hướng nhìn
    const ang = g.player.root?.rotation?.y ?? 0;
    x.save();
    x.translate(N / 2, N / 2);
    x.rotate(-ang + Math.PI);
    x.fillStyle = '#fff';
    x.strokeStyle = '#000';
    x.beginPath();
    x.moveTo(0, -6);
    x.lineTo(4.5, 5);
    x.lineTo(-4.5, 5);
    x.closePath();
    x.fill();
    x.stroke();
    x.restore();
  }
  // ---------------------------------------------------------------- the automap (Tab)
  automap() {
    const c = $('automap'),
      g = this.g,
      W = g.world.W,
      H = g.world.H;
    if (c.hidden) return;
    c.width = innerWidth;
    c.height = innerHeight;
    const x = c.getContext('2d'),
      s = Math.min(innerWidth / W, innerHeight / H) * 0.8,
      ox = (innerWidth - W * s) / 2,
      oy = (innerHeight - H * s) / 2;
    const sw = g.world.seen,
      bl = g.world.block;
    for (let z = 0; z < H; z++)
      for (let xx = 0; xx < W; xx++) {
        const i = z * W + xx;
        if (!sw[i]) continue;
        x.fillStyle = bl[i]
          ? 'rgba(140,110,70,.75)'
          : g.world.roadD[i] < g.world.def.roadWidth
            ? 'rgba(200,170,110,.3)'
            : 'rgba(80,60,40,.25)';
        x.fillRect(ox + xx * s, oy + z * s, s + 0.5, s + 0.5);
      }
    const T = g.world.def.town;
    x.font = '14px serif';
    if (T) {
      x.fillStyle = '#e8c870';
      x.fillText(T.sign || 'Long Môn Khách Điếm', ox + T.at[0] * s - 24, oy + T.at[1] * s);
    }
    for (const c of g.world.chests)
      if (!c.opened && sw[Math.floor(c.z) * W + Math.floor(c.x)]) {
        x.fillStyle = c.tier === 2 ? '#ffd040' : '#d0a050';
        x.fillRect(ox + c.x * s - 3, oy + c.z * s - 3, 6, 6);
      }
    for (const e of g.world.exits)
      if (sw[Math.floor(e.z) * W + Math.floor(e.x)]) {
        x.fillStyle = '#6ab0ff';
        x.fillText(e.name, ox + e.x * s - 20, oy + e.z * s);
      }
    x.fillStyle = '#ff5040';
    x.beginPath();
    x.arc(ox + g.player.p.x * s, oy + g.player.p.z * s, 4, 0, 7);
    x.fill();
  }
  // ---------------------------------------------------------------- making a hero
  create(saved, onStart, ask = null) {
    const box = $('create');
    box.innerHTML = '';
    document.getElementById('cloudbtn').hidden = !this.g.cloud.enabled;
    if (ask) return this.askSync(box, saved, ask, onStart);
    let cls = 'jian',
      sex = 'male',
      hair = 'Hair_SimpleParted';
    if (saved) {
      const c = el(
        'button',
        null,
        `Tiếp tục: ${saved.name} (${CLASSES[saved.cls].name} · Cấp ${saved.level})`,
      );
      c.onclick = () => onStart(saved);
      box.append(c);
      box.append(el('p', null, '— Hoặc tạo nhân vật mới —'));
    }
    const row = el('div', 'classes');
    for (const [k, C] of Object.entries(CLASSES)) {
      const d = el(
        'div',
        'cls' + (k === cls ? ' on' : ''),
        `<b>${C.name}</b><i>${C.icon} · Chưởng môn ${C.leader}</i>${C.desc}<br><br>${C.tree.map((t) => t.name).join(' · ')}`,
      );
      d.onclick = () => {
        cls = k;
        [...row.children].forEach((x) => x.classList.toggle('on', x === d));
      };
      row.append(d);
    }
    box.append(row);
    const opts = el('div', 'opts');
    for (const [v, t] of [
      ['male', 'Nam'],
      ['female', 'Nữ'],
    ]) {
      const b = el('button', v === sex ? 'on' : '', t);
      b.onclick = () => {
        sex = v;
        hair = v === 'female' ? 'Hair_Buns' : 'Hair_SimpleParted';
        [...opts.children].forEach((x) => x.classList.toggle('on', x === b));
      };
      opts.append(b);
    }
    box.append(opts);
    const name = el('input');
    name.placeholder = 'Tên nhân vật';
    name.maxLength = 16;
    name.value = ['Vô Danh', 'Hàn Giang', 'Cô Hồng', 'Thanh Sam', 'Yến Vân'][
      Math.floor(Math.random() * 5)
    ];
    box.append(name);
    const go = el('button', null, 'Bước vào giang hồ');
    go.onclick = () =>
      onStart({ fresh: true, cls, sex, hair, name: name.value.trim() || 'Vô Danh' });
    box.append(go);
    box.append(
      el(
        'p',
        null,
        'Chuột trái: di chuyển, tấn công, nhặt đồ · Q W E R hoặc chuột phải: thi triển võ học · 1: bình máu · 2: bình nội lực<br>I Hành trang · C Nhân vật · K Cây võ học · Tab Bản đồ · T Về thành · Z Treo máy · O Cài đặt treo máy · Esc Đóng',
      ),
    );
  }
}
