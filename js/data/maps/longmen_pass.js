// 龍門關: the pass beyond the 牛魔王's valley - pine slopes, the 黑風寨 camps, wolves and 山魅 in the hills, and the
// 白骨洞 in the cliffs to the north. Roads lead on to 天山, 崑崙山 and 崆峒山. A post-station town on the west side, where the road comes in.
export default {
  id: 'longmen_pass', name: '龍門關', sub: '黃沙古道以東', level: 6, seed: 6620,
  size: [250, 180],
  ground: { colors: ['#7a8a5a', '#6a7a4c', '#8a9466', '#5e6e46'], road: '#8a7a5a', noise: 0.04 },
  sky: { bg: 0x2a3440, fog: 0x3a4650, fogNear: 30, fogFar: 72, sun: 0xfff0d0, sunI: 1.6, hemi: [0xe8f0ff, 0x3a4a2a, 0.9] },
  road: [[22, 90], [46, 84], [80, 100], [116, 92], [150, 72], [186, 82], [214, 90], [232, 90]], roadWidth: 5,
  branches: [[[116, 92], [112, 56], [104, 28]], [[46, 84], [52, 44], [60, 14]], [[80, 100], [64, 140], [58, 168]], [[186, 82], [226, 60], [238, 56]]],
  props: { rock: 0.9, boulder: 0.3, pine: 0.9, shrub: 1.1, bones: 0.12, stele: 0.04, ruin: 0.05 },
  town: { at: [26, 90], radius: 14, sign: '龍門驛', npcs: [
    { id: 'stash', name: '倉庫', role: 'stash', at: [17, 88] },
    { id: 'shop', name: '驛丞', role: 'shop', at: [22, 84], look: { sex: 'male', hair: 'Hair_Beard', body: 'Ranger_Body', dye: { body: [1, 0.6, 0.6] } } },
    { id: 'smith', name: '鐵匠阿鐵', role: 'smith', at: [32, 96], look: { sex: 'female', hair: 'Hair_Buns', body: 'Ranger_Body', arms: 'Peasant_Arms', dye: { body: [2, 0, 1] } }, weapon: 'dao' },
    { id: 'elder', name: '老驛卒', role: 'talk', at: [20, 96], look: { sex: 'male', hair: 'Hair_Buzzed', body: 'Peasant_Body', dye: { body: [1, 0.33, 0.5] } },
      lines: ['黑風寨的人守著關口，寨主那桿槍，十個人近不了身。', '北邊崖上的白骨洞，住著白骨夫人，她身邊的骷髏殺不完。', '山裡的山魅力氣大，看見地上紅圈就快跑。', '血刀門的人也到這裡來了，聽說是衝著龍門刀莊的少主來的。'] },
  ] },
  zones: [
    { name: '松風嶺', at: [62, 64], radius: 22, level: 6, packs: 9, size: [3, 5], enemies: ['wolf', 'wolf', 'blackwind'], chests: 2 },
    { name: '黑風寨', at: [150, 110], radius: 22, level: 7, packs: 10, size: [3, 6], enemies: ['blackwind', 'blackwind', 'blackwind_dart', 'xuedao'], props: { tent: 0.3, crate: 0.5 }, chests: 2 },
    { name: '山魅谷', at: [78, 140], radius: 20, level: 7, packs: 7, size: [2, 4], enemies: ['troll', 'wolf', 'wolf'], props: { boulder: 0.6 } },
    { name: '亂葬崗', at: [180, 40], radius: 18, level: 8, packs: 7, size: [3, 5], enemies: ['bone', 'jiangshi', 'bonelet', 'bonelet'], props: { grave: 1.1 } },
    { name: '血刀營', at: [212, 140], radius: 16, level: 9, packs: 6, size: [3, 5], enemies: ['xuedao', 'xuedao', 'blackwind_dart', 'troll'], chests: 2 },
  ],
  champions: 0.22,
  boss: { kind: 'heifeng', at: [216, 90], level: 10, guards: ['blackwind', 'blackwind', 'blackwind_dart', 'xuedao'], clear: 11 },
  exits: [{ at: [8, 90], to: 'desert_road', name: '回黃沙古道', level: 1, back: [13, 90] },
    { at: [104, 24], to: 'bone_cave', name: '白骨洞', kind: 'cave', level: 9, back: [104, 30], face: Math.PI },
    { at: [60, 10], to: 'tianshan', name: '往天山', back: [60, 15] }, { at: [58, 170], to: 'kunlun', name: '往崑崙山', back: [58, 165] }, { at: [240, 56], to: 'kongtong', name: '往崆峒山', back: [235, 57] }],
};
