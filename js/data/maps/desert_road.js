// 黃沙古道: the road east out of 龍門客棧, through the bandits' badlands and the old graves, to the 牛魔王's lair.
// A map is data like this - world.js builds it. Coordinates are metres; x runs west to east, z north to south.
export default {
  id: 'desert_road', name: '黃沙古道', sub: '龍門鎮以東', level: 1, seed: 1207,
  size: [240, 170],
  // the ground: colours mixed by noise, the road's colour, the light and the air
  ground: { colors: ['#c8a46a', '#b8915a', '#d4b47c', '#a8865a'], road: '#9c7a4c', noise: 0.045 },
  sky: { bg: 0x3a2618, fog: 0x4a3220, fogNear: 30, fogFar: 70, sun: 0xffd8a0, sunI: 1.7, hemi: [0xffe8c8, 0x5a3a20, 0.9] },
  // the road the map is built around: from the town to the lair, through these points (kept free of rocks)
  road: [[16, 86], [44, 80], [70, 96], [100, 90], [128, 70], [160, 80], [192, 86], [218, 86], [232, 86]], roadWidth: 5,
  // side roads, off to the caves
  branches: [[[70, 96], [66, 124], [60, 146]], [[160, 80], [168, 112], [176, 140]]],
  // scattered things: kind -> how many per 100 m2; 'block' kinds stop movement
  props: { rock: 1.1, boulder: 0.25, deadtree: 0.35, shrub: 1.4, bones: 0.25, stele: 0.06, ruin: 0.08, grave: 0 },
  // the town: a safe circle with the inn, people, the way back in
  town: { at: [18, 86], radius: 15, npcs: [
    { id: 'stash', name: '倉庫', role: 'stash', at: [9, 84] },
    { id: 'shop', name: '客棧掌櫃', role: 'shop', at: [14, 80], look: { sex: 'male', hair: 'Hair_Beard', body: 'Peasant_Body', dye: { body: [1, 0.08, 0.6] } } },
    { id: 'smith', name: '鐵匠老韓', role: 'smith', at: [24, 92], look: { sex: 'male', hair: 'Hair_Buzzed', body: 'Ranger_Body', arms: 'Peasant_Arms', dye: { body: [2, 0, 1] } }, weapon: 'dao' },
    { id: 'elder', name: '說書人', role: 'talk', at: [12, 92], look: { sex: 'female', hair: 'Hair_Buns', body: 'Peasant_Body', dye: { body: [1, 0.55, 0.7] } },
      lines: ['東邊的古道不太平了。沙匪佔了烽火台，墳地裡的死人也爬了出來。',
        '龍門這地方，六大派的人都來過：寒江閣的柳寒煙、暴龍崖的冷笑天、幽冥教的屠千秋、龍門刀莊的奕叡少主、千佛寺的苦禪方丈，還有馭妖宗的墨無涯。',
        '馭妖宗的人說，牛魔王本是他們宗門的妖，不知怎麼掙脫了馭妖令，躲到東邊山谷裡去了。',
        '幽冥教跟千佛寺是死對頭，一個用毒，一個療傷。你要是兩邊都碰上，可別說認識我。',
        '按 K 看你那一派的武學樹。每升一級多一點武學點數，學了的武學放到 Q W E R 上就能用。', '聽說最東邊的山谷裡，住著一頭牛魔王。殺了牠的人，能拿到牠頭上的角。', '刀劍無眼，記得帶夠金創藥。按 1 到 4 就能喝。', '荒原南邊有個風蝕洞窟，裡頭全是蝙蝠；墳地再往南，是古戰場的墓穴，屍王就睡在最深處。', '過了牛魔王的山谷，就是龍門關。黑風寨的人把關口佔了。'] },
  ] },
  // areas: where packs of which enemies are, how many packs, how big
  zones: [
    { name: '風蝕荒原', at: [56, 90], radius: 22, level: 1, packs: 9, size: [2, 4], enemies: ['shanxiao', 'shanxiao', 'bandit'], chests: 2 },
    { name: '沙匪營寨', at: [104, 64], radius: 20, level: 2, packs: 9, size: [3, 5], enemies: ['bandit', 'bandit', 'bandit_spear', 'bandit_dart'], props: { tent: 0.25, crate: 0.4 }, chests: 2 },
    { name: '野狼坡', at: [40, 136], radius: 18, level: 2, packs: 7, size: [3, 5], enemies: ['wolf', 'wolf', 'shanxiao'], props: { deadtree: 0.6 } },
    { name: '古戰場墳地', at: [150, 116], radius: 21, level: 3, packs: 9, size: [3, 5], enemies: ['jiangshi', 'jiangshi', 'shanxiao', 'bone'], props: { grave: 1.2, stele: 0.3 }, chests: 2 },
    { name: '狐仙林', at: [158, 38], radius: 18, level: 3, packs: 7, size: [2, 4], enemies: ['fox', 'shanxiao', 'fox', 'wolf'], props: { deadtree: 1.2 } },
    { name: '血刀坡', at: [206, 130], radius: 16, level: 4, packs: 5, size: [2, 4], enemies: ['xuedao', 'bandit_spear', 'xuedao'] },
  ],
  champions: 0.18,   // chance a pack is led by a champion
  boss: { kind: 'bull', at: [208, 84], level: 5, guards: ['bandit_spear', 'jiangshi', 'jiangshi'], clear: 11 },
  exits: [{ at: [232, 86], to: 'longmen_pass', name: '往龍門關', level: 6, back: [226, 86] },
    { at: [60, 150], to: 'wind_cave', name: '風蝕洞窟', kind: 'cave', level: 3, back: [60, 146] },
    { at: [176, 145], to: 'old_tomb', name: '古戰場墓穴', kind: 'tomb', level: 5, back: [176, 140] }],
};
