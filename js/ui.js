// The interface: orbs, belt, skills and experience along the bottom; the inventory and paper doll, the character and
// skills sheet, the shop and the smith, a person's words; tooltips, item labels on the ground, damage numbers, the
// automap; and the screen where a new hero is made.
import * as THREE from 'three';
import { CLASSES, STAT, xpFor, skillDef, prereq, MAX_SKILL } from './data/classes.js?v=2';
import { SLOTS, POTIONS } from './data/items.js?v=2';
import { describe, value, makeItem, potion } from './items.js?v=2';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const EQ_ORDER = ['head', 'amulet', 'acc', 'weapon', 'body', 'arms', 'ring', 'legs', 'feet'];

export class UI {
  constructor(g) {
    this.g = g; this.open = { L: null, R: null }; this.labels = new Map(); this.selSkill = 0;
    for (const b of document.querySelectorAll('#sys button')) b.onclick = () => g.key(b.dataset.k);
    $('belt').innerHTML = ''; for (let i = 0; i < 4; i++) { const s = el('div', 'slot', `<span class="k">${i + 1}</span><span class="i"></span><span class="n"></span>`); s.onclick = () => g.usePotion(i); $('belt').append(s); }
    this.tipEl = $('tip');
    addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; if (!this.tipEl.hidden) this.placeTip(); });
  }
  // ---------------------------------------------------------------- the bottom bar
  buildSkills() {
    const P = this.g.player, box = $('skills'); box.innerHTML = '';
    P.bar.forEach((id, i) => { const S = id && skillDef(P.cls, id), s = el('div', 'slot skill', `<span class="k">${'QWER'[i]}</span>${S ? S.icon : ''}<div class="cd"></div>`);
      s.onclick = () => { this.selSkill = i; if (!S) { this.toggle('tree', 'R'); return; } if (this.g.touch) this.g.castAtNearest(i); this.refresh(); };
      s.onmouseenter = () => this.tip(S ? this.skillTip(S, P.lvl(S.id), `按 ${'QWER'[i]} 施展，或選中後按右鍵`) : `<div class="hint">空格：按 K 打開武學樹，把武學放進來</div>`); s.onmouseleave = () => this.untip();
      box.append(s); });
    this.refresh();
  }
  refresh() {
    const g = this.g, P = g.player; if (!P) return;
    document.querySelector('.orb.life .fill').style.height = (100 * P.life / P.maxLife) + '%'; document.querySelector('.orb.life span').textContent = `${Math.ceil(P.life)} / ${P.maxLife}`;
    document.querySelector('.orb.mana .fill').style.height = (100 * P.mana / P.maxMana) + '%'; document.querySelector('.orb.mana span').textContent = `${Math.floor(P.mana)} / ${P.maxMana}`;
    $('xp').firstChild.style.width = (100 * P.xp / xpFor(P.level)) + '%'; $('xp').title = `第 ${P.level} 級　經驗 ${P.xp} / ${xpFor(P.level)}`;
    [...$('belt').children].forEach((s, i) => { const b = P.belt[i]; s.querySelector('.i').textContent = b && b.n ? POTIONS[b.kind].icon : ''; s.querySelector('.n').textContent = b && b.n ? b.n : ''; s.querySelector('.i').style.color = b && b.kind === 'hp' ? '#ff6050' : '#6090ff'; });
    [...$('skills').children].forEach((s, i) => { const id = P.bar[i], S = id && skillDef(P.cls, id); s.classList.toggle('sel', i === this.selSkill); if (!S) return; s.classList.toggle('nomana', P.mana < S.mana); s.querySelector('.cd').style.height = (100 * Math.max(0, (P.cds[S.id] || 0) / (S.cd / ((S.type === 'buff' || S.type === 'summon') ? 1 : P.aspd)))) + '%'; });
  }
  area(name, sub) { $('area').innerHTML = `${name}<small>${sub || ''}</small>`; }
  // ---------------------------------------------------------------- panels
  toggle(which, side) { if (this.open[side] === which) return this.close(side); this.open[side] = which; this.render(); }
  close(side) { if (side) { this.open[side] = null; } else this.open = { L: null, R: null }; this.render(); this.untip(); }
  render() {
    for (const side of ['L', 'R']) { const box = $('panel' + side), w = this.open[side]; box.hidden = !w; if (!w) continue; box.innerHTML = ''; const x = el('button', 'close', '×'); x.onclick = () => this.close(side); box.append(x); this[w](box); }
  }
  inv(box) {
    const P = this.g.player; box.append(el('h3', null, '行囊'));
    const eq = el('div', 'equip');
    for (const s of EQ_ORDER) { const it = P.equip[s], c = el('div', 'eq', it ? `<b class="c${it.rarity}">${it.icon}</b>${it.name}` : `${SLOTS[s]}`);
      c.onclick = () => { if (it) { this.g.unequip(s); } }; this.hoverItem(c, it, () => (it ? '點一下卸下' : '')); eq.append(c); }
    box.append(eq);
    const grid = el('div', 'grid');
    for (let i = 0; i < P.inv.length; i++) { const it = P.inv[i], c = el('div', 'cell', it ? `<span class="c${it.rarity}">${it.icon}</span>` : '');
      if (it) { c.prepend(el('div', 'q', '')); c.firstChild.style.background = ['', '#3050c0', '#c0a030', '#a06020'][it.rarity] || ''; }
      c.onclick = (e) => { if (!it) return; if (this.open.R === 'shopPane') this.g.sell(i); else if (this.open.R === 'stashPane') this.g.toStash(i); else if (e.shiftKey) this.g.dropFromInv(i); else if (it.potion) this.g.beltPotion(i); else this.g.equip(i); };
      c.oncontextmenu = (e) => { e.preventDefault(); if (it && this.open.R === 'shopPane') this.g.sell(i); };
      this.hoverItem(c, it, () => (this.open.R === 'shopPane' ? `點一下賣出：${value(it)} 兩` : this.open.R === 'stashPane' ? '點一下存進倉庫' : it && it.potion ? '點一下放進腰帶' : '點一下裝備．Shift＋點一下丟棄'), true); grid.append(c); }
    box.append(grid); box.append(el('div', 'gold', `行囊 ${P.inv.filter(Boolean).length} / ${P.inv.length}　銀兩 ${P.gold}　回城符 ${P.tp}`));
  }
  char(box) {
    const P = this.g.player; box.append(el('h3', null, P.name));
    box.append(el('div', 'row2', `<span>${P.C.name}</span><span>第 ${P.level} 級</span>`));
    box.append(el('div', 'row2', `<span>經驗</span><span>${P.xp} / ${xpFor(P.level)}</span>`));
    box.append(el('div', 'row2', `<span>可分配點數</span><span class="cg">${P.points}</span>`));
    for (const k of ['str', 'dex', 'vit', 'ene']) { const r = el('div', 'stat', `<span>${STAT[k]}</span><span>${P[k]}</span>`); const b = el('button', null, '＋'); b.disabled = !P.points; b.onclick = () => this.g.addStat(k); r.append(b); box.append(r); }
    const [a, b] = P.wdmg, m = 1 + P[P.C.basic.stat] * 0.012 + P.t.dmgPct / 100;
    for (const [k, v] of [['傷害', `${Math.round(a * m)}–${Math.round(b * m)}${P.t.fire ? ` ＋火 ${P.t.fire}` : ''}`], ['防禦', P.def], ['生命', `${Math.ceil(P.life)} / ${P.maxLife}`], ['內力', `${Math.floor(P.mana)} / ${P.maxMana}`],
      ['攻擊速度', `+${P.t.aspd}%`], ['移動速度', `+${P.t.move}%`], ['吸血', `${P.t.leech}%`], ['尋寶', `+${P.t.find}%`]]) box.append(el('div', 'row2', `<span>${k}</span><span>${v}</span>`));
    for (const [k, v] of [['會心', `${Math.round(P.crit)}%`], ['閃避', `${Math.round(P.dodge)}%`], ['格擋', `${Math.round(P.block)}%`], ['減傷', `${Math.round(P.dr)}%`]]) box.append(el('div', 'row2', `<span>${k}</span><span>${v}</span>`));
    const buffs = Object.values(P.buffs); if (buffs.length) box.append(el('div', 'row2', `<span>運功中</span><span class="cg">${buffs.map((b) => `${b.name} ${Math.ceil(b.t)}秒`).join('、')}</span>`));
    box.append(el('h3', null, '武學')); box.append(el('div', 'row2', `<span>${P.C.name}．掌門 ${P.C.leader}</span><span>可用武學點數 <b class="cg">${P.spoints}</b></span>`));
    const tb = el('button', 'btn', '打開武學樹（K）'); tb.onclick = () => { this.open.R = 'tree'; this.render(); }; box.append(tb);
  }
  skillTip(S, lv, hint = '') {
    const n = Math.max(1, lv), rows = [`<div class="nm cg">${S.name}　${lv ? `第 ${lv} 重` : '未習得'}</div>`, `<div class="ty">${S.desc}</div>`];
    if (S.type === 'passive') rows.push(`<div class="af">${Object.entries(S.mods).map(([k, v]) => `${{ manaRegen: '內力回復', frostDmg: '寒冰傷害', move: '移動速度%', dodge: '閃避%', fire: '火焰傷害', burnPct: '灼燒%', lifePct: '生命%', defPct: '防禦%', poisonPct: '毒性%', dmgPct: '傷害%', crit: '會心%', thorns: '反傷', block: '格擋%', leech: '吸血%', aspd: '攻速%', regen: '生命回復', mana: '內力', summonPct: '召喚物強度%', summonLeech: '召喚吸血%', summonCount: '召喚數' }[k] || k} +${+(v * n).toFixed(1)}`).join('、')}</div>`);
    else { rows.push(`<div>內力 ${S.mana}　冷卻 ${S.cd} 秒</div>`); if (S.dmg && S.dmg[0]) rows.push(`<div>威力 ${Math.round((S.dmg[0] + S.dmg[1] * (n - 1)) * 100)}%（每重 +${Math.round(S.dmg[1] * 100)}%）</div>`);
      if (S.type === 'buff') rows.push(`<div class="af">持續 ${S.dur} 秒：${Object.entries(S.mods).map(([k, v]) => `${{ def: '防禦', thornsFrost: '凍緩攻擊者', crit: '會心%', dmgPct: '傷害%', aspd: '攻速%', dr: '減傷%', shield: '護體', defPct: '防禦%', summonPct: '召喚物強度%' }[k] || k} ${Array.isArray(v) ? Math.round(v[0] + v[1] * (n - 1)) : v}`).join('、')}</div>`);
      if (S.type === 'summon') rows.push(`<div class="af">召喚 ${Math.floor(S.count[0] + S.count[1] * (n - 1))} 隻，持續 ${S.dur} 秒</div>`);
      if (S.type === 'heal') rows.push(`<div class="af">回復 ${Math.round((S.heal[0] + S.heal[1] * (n - 1)) * 100)}% 生命</div>`); }
    rows.push(`<div class="hint">需要等級 ${S.req}${prereq(this.g.player.cls, S.id) ? `．需要先學「${skillDef(this.g.player.cls, prereq(this.g.player.cls, S.id)).name}」` : ''}${hint ? '<br>' + hint : ''}</div>`);
    return rows.join('');
  }
  tree(box) {
    const g = this.g, P = g.player, C = P.C; box.append(el('h3', null, `${C.name}武學`));
    box.append(el('div', 'row2', `<span>掌門 ${C.leader}</span><span>武學點數 <b class="cg">${P.spoints}</b></span>`));
    const cols = el('div', 'tree');
    for (const br of C.tree) {
      const col = el('div', 'branch', `<div class="bname">${br.name}</div>`);
      for (const S of br.skills) {
        const lv = P.lvl(S.id), pre = prereq(P.cls, S.id), open = P.level >= S.req && (!pre || P.lvl(pre) > 0), can = open && P.spoints > 0 && lv < MAX_SKILL;
        const t = el('div', 'tnode' + (lv ? ' got' : open ? '' : ' locked') + (S.type === 'passive' ? ' pass' : ''), `<div class="ti">${S.icon}</div><div class="tn">${S.name}</div><div class="tl">${lv}/${MAX_SKILL}</div>`);
        if (!open) t.append(el('div', 'treq', `${S.req}級`));
        t.onmouseenter = () => this.tip(this.skillTip(S, lv, can ? '點「＋」學一重' : lv && S.type !== 'passive' ? '點 Q W E R 放上技能欄' : '')); t.onmouseleave = () => this.untip();
        const btns = el('div', 'tbtns');
        if (can) { const b = el('button', 'plus', '＋'); b.onclick = (e) => { e.stopPropagation(); g.addSkill(S.id); this.tip(this.skillTip(S, P.lvl(S.id))); }; btns.append(b); }
        if (lv && S.type !== 'passive') for (let i = 0; i < 4; i++) { const b = el('button', 'key' + (P.bar[i] === S.id ? ' on' : ''), 'QWER'[i]); b.onclick = (e) => { e.stopPropagation(); g.bindSkill(i, S.id); }; btns.append(b); }
        t.append(btns); col.append(t);
      }
      cols.append(col);
    }
    box.append(cols);
    box.append(el('p', 'row2', '<span>每升一級得一點武學點數（每五級兩點）。學了的武學點 Q W E R 放上技能欄；被動武學學了就一直有效。</span>'));
  }
  shopPane(box) {
    const g = this.g, P = g.player, npc = this.shopNpc; box.append(el('h3', null, npc.name));
    const list = el('div', 'grid shoplist'); list.style.gridTemplateColumns = 'repeat(4, 1fr)';
    const goods = npc.role === 'shop' ? ['hp', 'mp', 'tp'].map((k) => ({ it: potion(k), price: POTIONS[k].value })) : g.smithStock.map((it) => ({ it, price: value(it) * 3 }));
    for (const { it, price } of goods) { const c = el('div', 'cell', `<span class="c${it.rarity}">${it.icon}</span><span>${price} 兩</span>`); c.onclick = () => g.buy(it, price, npc.role !== 'shop'); this.hoverItem(c, it, () => `點一下買下：${price} 兩`, false, price); list.append(c); }
    box.append(list);
    box.append(el('p', 'row2', `<span>點行囊裡的東西就能賣掉</span><span class="cg">${P.gold} 兩</span>`));
  }
  talkPane(box) {
    const n = this.talkNpc; box.append(el('h3', null, n.name)); const lines = n.def.lines || ['……'];
    const p = el('p', null, lines[this.talkI % lines.length]); p.style.lineHeight = '2'; p.style.color = '#d8ccb4'; box.append(p);
    const b = el('button', 'btn', '再聊聊'); b.onclick = () => { this.talkI++; this.render(); }; box.append(b);
  }
  stashPane(box) {
    const g = this.g, P = g.player; box.append(el('h3', null, '倉庫'));
    const grid = el('div', 'grid stash');
    P.stash.forEach((it, j) => { const c = el('div', 'cell', it ? `<span class="c${it.rarity}">${it.icon}</span>` : '');
      if (it) { c.prepend(el('div', 'q', '')); c.firstChild.style.background = ['', '#3050c0', '#c0a030', '#a06020'][it.rarity] || ''; c.onclick = () => g.fromStash(j); this.hoverItem(c, it, () => '點一下取回行囊'); }
      grid.append(c); });
    box.append(grid);
    const b = el('button', 'btn', '把行囊裡的黃色、金色裝備全部存入'); b.onclick = () => { const n = g.stashRare(); g.say(`存入 ${n} 件`); }; box.append(b);
    box.append(el('div', 'gold', `倉庫 ${P.stash.filter(Boolean).length} / ${P.stash.length}．點行囊裡的東西就能存進來`));
  }
  stash() { this.open.R = 'stashPane'; this.open.L = 'inv'; this.render(); }
  shop(npc) { this.shopNpc = npc; this.open.R = 'shopPane'; this.open.L = 'inv'; this.render(); }
  talk(npc) { this.talkNpc = npc; this.talkI = 0; this.open.R = 'talkPane'; this.render(); }
  // the auto-play settings: on/off, range, potions, skills, what to pick up, the trip home
  autoPane(box) {
    const A = this.g.auto, S = A.set, P = this.g.player; box.append(el('h3', null, '自動練功'));
    const go = el('button', 'bigbtn' + (A.on ? ' on' : ''), A.on ? '停止自動練功（Z）' : '開始自動練功（Z）'); go.onclick = () => { A.toggle(); this.render(); }; box.append(go);
    const row = (title, opts, cur, set) => { box.append(el('h4', null, title)); const r = el('div', 'toggles'); for (const [v, t] of opts) { const b = el('button', 'tg' + (v === cur ? ' on' : ''), t); b.onclick = () => { set(v); this.g.save(); this.render(); }; r.append(b); } box.append(r); };
    const flags = (title, list) => { box.append(el('h4', null, title)); const r = el('div', 'toggles'); for (const [get, setv, t] of list) { const b = el('button', 'tg' + (get() ? ' on' : ''), t); b.onclick = () => { setv(!get()); this.g.save(); this.render(); }; r.append(b); } box.append(r); };
    row('練功範圍（從開始的地方算起）', [[15, '小'], [28, '中'], [45, '大'], [80, '整張地圖']], S.range, (v) => (S.range = v));
    row('清完地圖後', [[0, '停下'], [1, '去下一處（只去不超過自己 1 級的）'], [2, '去下一處（2 級內）'], [4, '去下一處（4 級內）']], S.travel ? S.gap : 0, (v) => { S.travel = v > 0; if (v) S.gap = v; });
    row('生命低於多少喝金創藥', [[30, '30%'], [45, '45%'], [60, '60%'], [75, '75%']], S.hp, (v) => (S.hp = v));
    row('內力低於多少喝回氣丹', [[0, '不喝'], [25, '25%'], [40, '40%'], [60, '60%']], S.mp, (v) => (S.mp = v));
    flags('使用技能欄上的武學', P.bar.map((id, i) => [() => S.skills[i] !== false, (v) => (S.skills[i] = v), `${'QWER'[i]}　${id ? skillDef(P.cls, id).name : '（空）'}`]));
    flags('撿哪些東西', [['gold', '銀兩'], ['potion', '藥品'], ['r0', '白色'], ['r1', '藍色'], ['r2', '黃色'], ['r3', '金色']].map(([k, t]) => [() => S.loot[k], (v) => (S.loot[k] = v), t]));
    flags('回城補給', [[() => S.stash, (v) => (S.stash = v), '黃金裝備存倉庫'], [() => S.sellFull, (v) => (S.sellFull = v), '背包滿了就回城'], [() => S.refill, (v) => (S.refill = v), '紅藥用完就回城'], [() => S.sell.r0, (v) => (S.sell.r0 = v), '賣白色'], [() => S.sell.r1, (v) => (S.sell.r1 = v), '賣藍色'], [() => S.avoidBoss, (v) => (S.avoidBoss = v), '避開首領'], [() => S.advance, (v) => (S.advance = v), '清完往前推進']]);
    box.append(el('p', 'row2', '<span>回城會用掉一張回城符，補給時自動賣裝、把黃色和金色的裝備存進倉庫、補藥、補符，再從傳送門回到原處繼續。黃色和金色的裝備不會賣。手動點地面移動就會停止自動。</span>'));
  }
  autoState(on) { document.getElementById('autobtn').classList.toggle('on', on); document.getElementById('autotag').hidden = !on; if (this.open.R === 'autoPane') this.render(); }
  // ---------------------------------------------------------------- tooltips
  hoverItem(elem, it, hint, compare = false, price = null) {
    if (!it) return;
    elem.onmouseenter = () => { let cmp = hint(); if (compare && !it.potion && this.g.player.equip[it.slot]) cmp += '<br>身上：' + this.g.player.equip[it.slot].name; this.tip(describe(it, { compare: cmp, price })); };
    elem.onmouseleave = () => this.untip();
  }
  tip(html) { this.tipEl.innerHTML = html; this.tipEl.hidden = false; this.placeTip(); }
  untip() { this.tipEl.hidden = true; }
  placeTip() { const t = this.tipEl, w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.min(innerWidth - w - 8, Math.max(8, this.mx - w / 2)) + 'px'; t.style.top = Math.max(8, this.my - h - 16) + 'px'; }
  // ---------------------------------------------------------------- things over the world
  num(sx, sy, text, cls) { const d = el('div', 'num ' + (cls || ''), text); d.style.left = sx + 'px'; d.style.top = sy + 'px'; $('nums').append(d); setTimeout(() => d.remove(), 900); }
  // labels: item names on the ground (click to pick up), townsfolk, portals
  label(key, text, cls, onclick) {
    let d = this.labels.get(key); if (!d) { d = el('div', 'label ' + (cls || ''), text); if (onclick) d.onmousedown = (e) => { e.stopPropagation(); e.preventDefault(); onclick(); }; $('labels').append(d); this.labels.set(key, d); }
    return d;
  }
  unlabel(key) { const d = this.labels.get(key); if (d) { d.remove(); this.labels.delete(key); } }
  clearLabels() { for (const d of this.labels.values()) d.remove(); this.labels.clear(); }
  target(e) {
    const t = $('target'); if (!e) { t.hidden = true; return; } t.hidden = false;
    t.querySelector('.tname').innerHTML = `<span class="${e.boss ? 'c3' : e.champion ? 'c1' : 'c0'}">${e.name}</span>`;
    t.querySelector('.tbar b').style.width = (e.npc ? 100 : 100 * Math.max(0, e.life) / e.maxLife) + '%'; t.querySelector('.tbar').hidden = !!e.npc;
    t.querySelector('.taff').textContent = e.affixes && e.affixes.length ? e.affixes.map((k) => this.g.AFFIXES[k].name).join('・') : e.npc ? (e.role === 'shop' ? '買賣藥品與符' : e.role === 'smith' ? '兵器與護具' : '') : '';
  }
  // ---------------------------------------------------------------- the automap (Tab)
  automap() {
    const c = $('automap'), g = this.g, W = g.world.W, H = g.world.H; if (c.hidden) return;
    c.width = innerWidth; c.height = innerHeight; const x = c.getContext('2d'), s = Math.min(innerWidth / W, innerHeight / H) * 0.8, ox = (innerWidth - W * s) / 2, oy = (innerHeight - H * s) / 2;
    const sw = g.world.seen, bl = g.world.block;
    for (let z = 0; z < H; z++) for (let xx = 0; xx < W; xx++) { const i = z * W + xx; if (!sw[i]) continue; x.fillStyle = bl[i] ? 'rgba(140,110,70,.75)' : g.world.roadD[i] < g.world.def.roadWidth ? 'rgba(200,170,110,.3)' : 'rgba(80,60,40,.25)'; x.fillRect(ox + xx * s, oy + z * s, s + 0.5, s + 0.5); }
    const T = g.world.def.town; x.font = '14px serif'; if (T) { x.fillStyle = '#e8c870'; x.fillText(T.sign || '龍門客棧', ox + T.at[0] * s - 24, oy + T.at[1] * s); }
    for (const c of g.world.chests) if (!c.opened && sw[Math.floor(c.z) * W + Math.floor(c.x)]) { x.fillStyle = c.tier === 2 ? '#ffd040' : '#d0a050'; x.fillRect(ox + c.x * s - 3, oy + c.z * s - 3, 6, 6); }
    for (const e of g.world.exits) if (sw[Math.floor(e.z) * W + Math.floor(e.x)]) { x.fillStyle = '#6ab0ff'; x.fillText(e.name, ox + e.x * s - 20, oy + e.z * s); }
    x.fillStyle = '#ff5040'; x.beginPath(); x.arc(ox + g.player.p.x * s, oy + g.player.p.z * s, 4, 0, 7); x.fill();
  }
  // ---------------------------------------------------------------- making a hero
  create(saved, onStart) {
    const box = $('create'); box.innerHTML = ''; let cls = 'jian', sex = 'male', hair = 'Hair_SimpleParted';
    if (saved) { const c = el('button', null, `繼續：${saved.name}（${CLASSES[saved.cls].name}　第 ${saved.level} 級）`); c.onclick = () => onStart(saved); box.append(c); box.append(el('p', null, '— 或者，創造新的角色 —')); }
    const row = el('div', 'classes');
    for (const [k, C] of Object.entries(CLASSES)) { const d = el('div', 'cls' + (k === cls ? ' on' : ''), `<b>${C.icon}　${C.name}</b><i>掌門 ${C.leader}</i>${C.desc}<br><br>${C.tree.map((t) => t.name).join('・')}`); d.onclick = () => { cls = k; [...row.children].forEach((x) => x.classList.toggle('on', x === d)); }; row.append(d); }
    box.append(row);
    const opts = el('div', 'opts'); for (const [v, t] of [['male', '男'], ['female', '女']]) { const b = el('button', v === sex ? 'on' : '', t); b.onclick = () => { sex = v; hair = v === 'female' ? 'Hair_Buns' : 'Hair_SimpleParted'; [...opts.children].forEach((x) => x.classList.toggle('on', x === b)); }; opts.append(b); }
    box.append(opts);
    const name = el('input'); name.placeholder = '名號'; name.maxLength = 8; name.value = ['無名', '寒江', '孤鴻', '青衫', '燕雲'][Math.floor(Math.random() * 5)]; box.append(name);
    const go = el('button', null, '踏入江湖'); go.onclick = () => onStart({ fresh: true, cls, sex, hair, name: name.value.trim() || '無名' }); box.append(go);
    box.append(el('p', null, '左鍵移動、攻擊、撿東西．Q W E R 或右鍵施展武學．1–4 喝藥<br>I 行囊．C 角色．K 武學樹．Tab 地圖．T 回城．Z 自動練功．O 自動設定．Esc 關閉'));
  }
}
