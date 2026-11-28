// The classes. Each: its weapon, how its plain attack works, its starting stats, its look, and three skills.
// A skill is data: type (proj: a projectile; aoe: around you; cone: in front; line: a thrust ahead; dash: you rush to a
// point, hitting what you pass; blink: you vanish and reappear), damage (times weapon damage, plus per skill level),
// mana, cooldown, the clip it plays, and type-specific numbers. combat.js runs them.
export const CLASSES = {
  jian: {
    name: '劍客', weapon: 'jian', start: 'jian1', desc: '一劍一氣，近可旋身斬群敵，遠可發劍氣破陣。',
    stats: { str: 20, dex: 22, vit: 20, ene: 15 }, life: 50, mana: 25,
    basic: { range: 1.9, clip: ['Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C'], stat: 'str' },
    look: { body: 'Peasant_Body', arms: 'Peasant_Arms', legs: 'Peasant_Legs', feet: 'Peasant_Feet', dye: { body: [1, 0.6, 0.8], legs: [2, 0, 1] } },
    skills: [
      { id: 'jianqi', name: '劍氣', icon: '氣', type: 'proj', dmg: [1.2, 0.18], mana: 4, cd: 0.35, clip: 'Sword_Regular_B', speed: 17, range: 13, radius: 0.7, pierce: 2, fx: 'crescent', color: 0x9fe8ff, desc: '揮劍放出一道劍氣，可貫穿兩個敵人。' },
      { id: 'xuanfeng', name: '旋風劍', icon: '旋', type: 'aoe', dmg: [1.7, 0.22], mana: 9, cd: 1.4, clip: 'Sword_Heavy_Combo', radius: 3.4, fx: 'ring', color: 0xffe0a0, desc: '旋身連斬，傷及身旁所有敵人。' },
      { id: 'qinggong', name: '輕功', icon: '輕', type: 'dash', dmg: [0.8, 0.12], mana: 6, cd: 2.2, clip: 'Sword_Dash', dist: 7.5, radius: 1.4, fx: 'trail', color: 0xffffff, desc: '踏風而行，瞬間掠至前方，沿途敵人皆受傷。' },
    ],
  },
  qiang: {
    name: '槍俠', weapon: 'qiang', start: 'qiang1', desc: '長槍一丈，刺、掃、衝，以力破巧。',
    stats: { str: 26, dex: 18, vit: 24, ene: 10 }, life: 60, mana: 18,
    basic: { range: 2.6, clip: ['Sword_Dash', 'Melee_Hook'], stat: 'str' },
    look: { body: 'Ranger_Body', arms: 'Ranger_Arms', legs: 'Ranger_Legs', feet: 'Ranger_Feet_Boots', dye: { body: [1, 0.02, 0.8], legs: [2, 0, 1] } },
    skills: [
      { id: 'tuci', name: '突刺', icon: '刺', type: 'line', dmg: [1.6, 0.2], mana: 4, cd: 0.5, clip: 'Sword_Dash', length: 5, width: 1.2, fx: 'thrust', color: 0xffd8a0, desc: '直刺而出，前方一線的敵人都會被貫穿。' },
      { id: 'hengsao', name: '橫掃千軍', icon: '掃', type: 'cone', dmg: [1.5, 0.2], mana: 8, cd: 1.2, clip: 'Sword_Heavy_Combo', radius: 3.6, angle: 140, fx: 'arc', color: 0xffc070, knock: 2.5, desc: '大槍橫掃，擊退前方扇形範圍的敵人。' },
      { id: 'chongfeng', name: '衝鋒', icon: '衝', type: 'dash', dmg: [1.3, 0.18], mana: 7, cd: 2.5, clip: 'Sword_Dash', dist: 9, radius: 1.6, stun: 1.2, fx: 'trail', color: 0xffa060, desc: '挺槍衝鋒，撞上的敵人短暫暈眩。' },
    ],
  },
  anqi: {
    name: '暗器', weapon: 'anqi', start: 'anqi1', desc: '袖裡乾坤，飛鏢連發，來無影去無蹤。',
    stats: { str: 15, dex: 28, vit: 18, ene: 20 }, life: 44, mana: 32,
    basic: { range: 12, clip: ['OverhandThrow'], stat: 'dex', proj: { speed: 20, radius: 0.5, fx: 'dart', color: 0xd0d8e0 } },
    look: { body: 'Ranger_Body', arms: 'Ranger_Arms', legs: 'Ranger_Legs', feet: 'Ranger_Feet_Boots', head: 'Ranger_Head_Hood', dye: { body: [2, 0, 1], legs: [2, 0, 1], head: [2, 0, 1] } },
    skills: [
      { id: 'feibiao', name: '天女散花', icon: '散', type: 'proj', dmg: [0.85, 0.12], mana: 6, cd: 0.6, clip: 'OverhandThrow', count: 5, spread: 0.55, speed: 20, range: 12, radius: 0.5, fx: 'dart', color: 0xd0d8e0, desc: '一手撒出五枚飛鏢，呈扇形飛散。' },
      { id: 'dubiao', name: '毒鏢', icon: '毒', type: 'proj', dmg: [0.6, 0.1], mana: 5, cd: 0.8, clip: 'OverhandThrow', speed: 18, range: 13, radius: 0.5, poison: [2.2, 0.35], fx: 'dart', color: 0x80ff60, desc: '淬毒的飛鏢，中者持續失血。' },
      { id: 'yandun', name: '煙遁', icon: '遁', type: 'blink', dmg: [0, 0], mana: 8, cd: 3, clip: 'Roll', dist: 9, slow: 2.5, radius: 3, fx: 'smoke', color: 0xa0a0a0, desc: '擲下煙丸遁走，原地煙霧使敵人遲緩。' },
    ],
  },
};
// how much a stat point gives
export const STAT = { str: '力量', dex: '身法', vit: '根骨', ene: '內力' };
export const xpFor = (lvl) => Math.round(80 * Math.pow(lvl, 1.6));
