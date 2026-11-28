// 古戰場墓穴: the tomb under the old battlefield - halls of coffins joined by passages, the 屍王 in the last of them.
export default {
  id: 'old_tomb', name: '古戰場墓穴', sub: '黃沙古道 · 地下', level: 5, seed: 5507, style: 'tomb', home: 'desert_road', rooms: 13,
  size: [120, 84],
  ground: { colors: ['#4a4640', '#403c36', '#54504a', '#3a3630'] }, wall: 0x7a7468, torch: 0x60ffa0,
  sky: { bg: 0x040505, fog: 0x080a09, fogNear: 14, fogFar: 40, sun: 0x80c0a0, sunI: 0.25, hemi: [0x7a8a80, 0x181c1a, 0.55] },
  props: { coffin: 0.5, urn: 0.6, bones: 0.6, stele: 0.08 },
  bands: [
    { at: [0.06, 0.5], level: 5, packs: 9, size: [3, 5], enemies: ['jiangshi', 'jiangshi', 'bone', 'bonelet'] },
    { at: [0.45, 0.95], level: 6, packs: 9, size: [3, 6], enemies: ['jiangshi', 'bone', 'bonelet', 'bonelet', 'troll'] },
  ],
  champions: 0.28, chests: 5,
  boss: { kind: 'shiwang', level: 7, guards: ['jiangshi', 'jiangshi', 'bone'] },
  exits: [{ at: 'entrance', to: 'desert_road', name: '出墓', kind: 'out' }],
};
