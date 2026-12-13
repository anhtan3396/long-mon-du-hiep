// Thông Thiên Tháp: tháp thử thách không giới hạn tầng cho người chơi cấp cao (bản đồ thường tới cấp ~93 từ 13/12).
// Mỗi tầng là một hầm (động hoặc mộ) sinh theo số tầng: quái mạnh dần, cuối tầng có Thủ Tháp (boss) và rương thủ lĩnh.
// Hạ Thủ Tháp thì mở cổng lên tầng tiếp theo (main.bossDown). Tầng 1 quái cấp 30, mỗi tầng +2 cấp.
import { rng, hash } from './jianghu.js';

export const TOWER_MIN = 30; // (cấp người chơi tối thiểu để vào tháp)
export const towerLevel = (f) => 28 + f * 2;
const FOES = [
  ['bat', 'wolf', 'bone', 'troll', 'fox'],
  ['jiangshi', 'bone', 'bonelet', 'troll', 'shanxiao'],
  ['blackwind', 'blackwind_dart', 'xuedao', 'bandit_spear', 'bandit_dart'],
  ['xuedao', 'troll', 'wolf', 'jiangshi', 'blackwind'],
];
const BOSSES = ['batking', 'shiwang', 'bailady', 'bull', 'heifeng'];
const TORCH = [0xff8a40, 0x60ffa0, 0xa080ff, 0xff6040, 0x60c0ff];

export function towerDef(f, home) {
  const R = rng(hash('tower' + f)),
    L = towerLevel(f),
    tomb = f % 2 === 0,
    foes = FOES[f % FOES.length],
    pick = () => foes[Math.floor(R() * foes.length)];
  return {
    id: 'tower',
    tower: f,
    name: `Thông Thiên Tháp · Tầng ${f}`,
    sub: `Quái cấp ${L} · Hạ Thủ Tháp để lên tầng ${f + 1}`,
    level: L,
    seed: hash('tower' + f) % 100000,
    style: tomb ? 'tomb' : 'cave',
    home,
    region: home,
    rooms: 8,
    size: [84, 64],
    ground: {
      colors: tomb
        ? ['#4a4640', '#403c36', '#54504a', '#3a3630']
        : ['#3a3028', '#2e2620', '#46382c', '#342a22'],
    },
    wall: tomb ? 0x7a7468 : 0x6a5846,
    torch: TORCH[f % TORCH.length],
    sky: {
      bg: 0x050403,
      fog: 0x0a0806,
      fogNear: 14,
      fogFar: 40,
      sun: 0x8090c0,
      sunI: 0.25,
      hemi: [0x8a7a6a, 0x201810, 0.55],
    },
    props: tomb
      ? { coffin: 0.4, urn: 0.5, bones: 0.5 }
      : { stalag: 0.8, rock: 0.4, bones: 0.4, shroom: 0.5 },
    bands: [
      { at: [0.06, 0.55], level: L, packs: 6, size: [3, 5], enemies: [pick(), pick(), pick()] },
      { at: [0.5, 0.92], level: L + 1, packs: 6, size: [4, 6], enemies: [pick(), pick(), pick()] },
    ],
    champions: 0.4,
    chests: 2,
    boss: {
      kind: BOSSES[f % BOSSES.length],
      level: L + 2,
      guards: [pick(), pick(), pick()],
    },
    exits: [{ at: 'entrance', to: home, name: 'Ra khỏi tháp', kind: 'out' }],
  };
}
