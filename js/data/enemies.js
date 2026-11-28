// The enemies. A human (outfit and weapon from the rig's parts, randomised looks) or a monster preset (rig/monsters.js).
// Stats are for level 1 and grow with the area's level (life x1.22, damage x1.15 a level). ai: melee (walk up and
// strike), ranged (keep away and shoot), hopper (jiangshi: slow hops, hard to stagger), boss (charges and stomps).
export const ENEMIES = {
  bandit: { name: '沙匪', human: true, weapon: 'dao', life: 16, dmg: [2, 4], speed: 3.3, range: 1.7, attack: ['Sword_Regular_A', 'Sword_Regular_B'], ai: 'melee', xp: 12,
    looks: { body: ['Peasant_Body', 'Ranger_Body'], legs: ['Peasant_Legs', 'Ranger_Legs'], feet: ['Peasant_Feet', 'Ranger_Feet_Boots'], head: [null, 'Ranger_Head_Hood'], arms: ['Peasant_Arms'], hue: [0.06, 0.1, 0.02] } },
  bandit_spear: { name: '沙匪槍手', human: true, weapon: 'qiang', life: 20, dmg: [3, 5], speed: 3, range: 2.4, attack: ['Sword_Dash'], ai: 'melee', xp: 15,
    looks: { body: ['Ranger_Body'], legs: ['Ranger_Legs'], feet: ['Ranger_Feet_Boots'], head: ['Ranger_Head_Hood'], arms: ['Ranger_Arms'], hue: [0.0, 0.08] } },
  bandit_dart: { name: '沙匪鏢手', human: true, weapon: 'anqi', life: 12, dmg: [2, 4], speed: 3.2, range: 9, attack: ['OverhandThrow'], ai: 'ranged', proj: { speed: 15, fx: 'dart', color: 0xd0d8e0 }, xp: 15,
    looks: { body: ['Peasant_Body'], legs: ['Peasant_Legs'], feet: ['Peasant_Feet'], head: ['Ranger_Head_Hood'], arms: ['Peasant_Arms'], hue: [0.12, 0.3] } },
  shanxiao: { name: '山魈', monster: 'shanxiao', life: 10, dmg: [1, 3], speed: 4.4, range: 1.4, attack: ['Sword_Regular_B'], ai: 'melee', xp: 8 },
  jiangshi: { name: '殭屍', monster: 'jiangshi', life: 26, dmg: [3, 6], speed: 1.9, range: 1.5, attack: ['Zombie_Scratch'], ai: 'hopper', xp: 16, poise: 0.7 },
  fox: { name: '狐妖', monster: 'fox', life: 16, dmg: [3, 5], speed: 3.2, range: 9, attack: ['Spell_Simple_Shoot'], ai: 'ranged', proj: { speed: 10, fx: 'wind', color: 0xd8f0ff }, xp: 22 },
  bull: { name: '牛魔王', monster: 'bull', boss: true, life: 420, dmg: [9, 15], speed: 3, range: 2.8, attack: ['Sword_Heavy_Combo', 'Sword_Regular_A'], ai: 'boss', xp: 600, poise: 0.95 },
};
// champions: a random affix or two, a blue name, a coloured ring underfoot
export const AFFIXES = {
  strong: { name: '強壯', life: 2.2 }, fast: { name: '迅捷', speed: 1.45, aspd: 1.35 }, fury: { name: '狂暴', dmg: 1.6 },
  frost: { name: '冰寒', slow: 1.6, color: 0x80c8ff }, fire: { name: '烈焰', fire: 4, color: 0xff7030 }, stone: { name: '石膚', armor: 0.5 },
};
