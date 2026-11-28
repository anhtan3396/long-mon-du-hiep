// 白骨洞: 白骨夫人's cave in the cliffs above the pass - bone spirits, skeletons, and her in the deepest cavern.
export default {
  id: 'bone_cave', name: '白骨洞', sub: '龍門關 · 崖下', level: 9, seed: 9910, style: 'cave', home: 'longmen_pass',
  size: [120, 86],
  ground: { colors: ['#4a4448', '#3c3640', '#544c52', '#36303a'] }, wall: 0x8a8088, torch: 0xa080ff,
  sky: { bg: 0x050407, fog: 0x0a080c, fogNear: 14, fogFar: 40, sun: 0xa090d0, sunI: 0.25, hemi: [0x8a80a0, 0x181420, 0.55] },
  props: { stalag: 0.8, bones: 1.1, urn: 0.3, shroom: 0.5 },
  bands: [
    { at: [0.06, 0.5], level: 9, packs: 9, size: [3, 5], enemies: ['bone', 'bonelet', 'bonelet', 'bat'] },
    { at: [0.45, 0.95], level: 10, packs: 9, size: [3, 6], enemies: ['bone', 'bone', 'bonelet', 'troll', 'bat'] },
  ],
  champions: 0.3, chests: 5,
  boss: { kind: 'bailady', level: 11, guards: ['bone', 'bone', 'bonelet', 'bonelet'] },
  exits: [{ at: 'entrance', to: 'longmen_pass', name: '出洞', kind: 'out' }],
};
