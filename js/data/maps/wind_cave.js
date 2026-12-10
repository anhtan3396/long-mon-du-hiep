// 風蝕洞窟: a cave under the badlands, south of the road. Bats, wolves that den in the dark, and the 蝠王 at the far end.
// An interior: style 'cave' grows caverns from noise; bands put packs by how far in they are (0 the mouth, 1 the deepest).
export default {
  id: 'wind_cave',
  name: 'Phong Thực Động Quật',
  sub: 'Hoàng Mạc Cổ Đạo · Dưới lòng đất',
  level: 3,
  seed: 3301,
  style: 'cave',
  home: 'desert_road',
  size: [110, 80],
  ground: { colors: ['#3a3028', '#2e2620', '#46382c', '#342a22'] },
  wall: 0x6a5846,
  torch: 0xff8a40,
  sky: {
    bg: 0x050403,
    fog: 0x0a0806,
    fogNear: 14,
    fogFar: 40,
    sun: 0x8090c0,
    sunI: 0.25,
    hemi: [0x8a7a6a, 0x201810, 0.55],
  },
  props: { stalag: 0.9, rock: 0.6, bones: 0.5, shroom: 0.7 },
  bands: [
    { at: [0.08, 0.45], level: 3, packs: 8, size: [3, 5], enemies: ['bat', 'bat', 'shanxiao'] },
    { at: [0.4, 0.95], level: 4, packs: 9, size: [3, 5], enemies: ['bat', 'wolf', 'wolf', 'bone'] },
  ],
  champions: 0.25,
  chests: 4,
  boss: { kind: 'batking', level: 5, guards: ['bat', 'bat', 'bat', 'wolf'] },
  exits: [{ at: 'entrance', to: 'desert_road', name: 'Ra khỏi động', kind: 'out' }],
};
