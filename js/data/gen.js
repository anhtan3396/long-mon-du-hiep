// A region of the 江湖圖 made into a map: the town (a sect's gate if a sect lives there), roads out to every
// neighbouring region (an exit on the side it lies), areas of monsters and of the local gangs, a gang chief at the far
// end, chests, and a cave or a tomb with a monster boss. The same def world.js builds for hand-made maps.
import { REGIONS, SECTS, rng, hash, gangFoes, smallSchools } from './jianghu.js';

const BIOMES = {
  desert: {
    colors: ['#c8a46a', '#b8915a', '#d4b47c', '#a8865a'],
    road: '#9c7a4c',
    sky: { bg: 0x3a2618, fog: 0x4a3220, sun: 0xffd8a0, sunI: 1.7, hemi: [0xffe8c8, 0x5a3a20, 0.9] },
    props: {
      rock: 1.1,
      boulder: 0.25,
      deadtree: 0.35,
      shrub: 1.4,
      bones: 0.25,
      stele: 0.05,
      ruin: 0.06,
    },
    foes: ['bandit', 'bandit_spear', 'bandit_dart', 'shanxiao', 'jiangshi', 'fox', 'wolf'],
    cave: 'cave',
  },
  snow: {
    colors: ['#dfe6ec', '#cdd6de', '#eef2f5', '#b8c4ce'],
    road: '#9aa4ae',
    sky: { bg: 0x9aa8b8, fog: 0xb8c4d0, sun: 0xf0f4ff, sunI: 1.5, hemi: [0xf0f8ff, 0x6a7a8a, 1.0] },
    props: { pine: 0.7, rock: 0.8, boulder: 0.35, bones: 0.1, stele: 0.03 },
    foes: ['wolf', 'wolf', 'troll', 'bone', 'bat', 'bonelet'],
    cave: 'cave',
    wall: 0x8a94a0,
  },
  mountain: {
    colors: ['#8a8470', '#7a745e', '#9a9480', '#6e6a58'],
    road: '#8a7a5a',
    sky: { bg: 0x2a3440, fog: 0x3a4650, sun: 0xfff0d0, sunI: 1.6, hemi: [0xe8f0ff, 0x3a4a2a, 0.9] },
    props: { rock: 1.1, boulder: 0.45, pine: 0.5, shrub: 0.9, stele: 0.04 },
    foes: ['wolf', 'troll', 'shanxiao', 'blackwind', 'blackwind_dart'],
    cave: 'cave',
  },
  forest: {
    colors: ['#6a8a4a', '#5a7a3e', '#7a9a58', '#4e6e38'],
    road: '#8a7a50',
    sky: { bg: 0x2a3a2a, fog: 0x3a4a3a, sun: 0xfff4d8, sunI: 1.5, hemi: [0xe8ffe0, 0x2a3a1a, 0.9] },
    props: { pine: 1.4, shrub: 1.6, rock: 0.5, deadtree: 0.15, ruin: 0.04 },
    foes: ['wolf', 'fox', 'shanxiao', 'bat', 'troll'],
    cave: 'cave',
    wall: 0x5a5a48,
  },
  plain: {
    colors: ['#a89a6a', '#988a5a', '#b8aa78', '#8a7e52'],
    road: '#7a6a4a',
    sky: { bg: 0x3a3428, fog: 0x4a4434, sun: 0xffe8c0, sunI: 1.6, hemi: [0xfff0d8, 0x4a3a24, 0.9] },
    props: {
      shrub: 1.3,
      rock: 0.6,
      ruin: 0.12,
      stele: 0.08,
      grave: 0.08,
      deadtree: 0.2,
      pine: 0.15,
    },
    foes: ['blackwind', 'blackwind_dart', 'xuedao', 'bandit_spear', 'jiangshi', 'bone'],
    cave: 'tomb',
  },
  south: {
    colors: ['#4e7a44', '#3e6a3a', '#5e8a50', '#36602f'],
    road: '#7a6440',
    sky: {
      bg: 0x1e2e22,
      fog: 0x2e4232,
      sun: 0xfff0c8,
      sunI: 1.5,
      hemi: [0xe0ffe0, 0x1a3a1a, 0.95],
    },
    props: { shrub: 2.0, pine: 0.9, rock: 0.4, shroom: 0.3, bones: 0.1 },
    foes: ['fox', 'bat', 'troll', 'bone', 'jiangshi', 'wolf'],
    cave: 'cave',
    wall: 0x4a5a40,
  },
  water: {
    colors: ['#7a9a6a', '#6a8a5c', '#8aaa78', '#5e7e52'],
    road: '#8a7e5e',
    sky: {
      bg: 0x2e3a40,
      fog: 0x4a5a60,
      sun: 0xfff4e0,
      sunI: 1.5,
      hemi: [0xe8f8ff, 0x2a3a2a, 0.95],
    },
    props: { shrub: 1.4, pine: 0.6, rock: 0.5, ruin: 0.08, stele: 0.06 },
    foes: ['xuedao', 'blackwind', 'blackwind_dart', 'fox', 'shanxiao'],
    cave: 'tomb',
  },
};
const CAVE_FOES = {
  cave: ['bat', 'bat', 'wolf', 'bone', 'troll'],
  tomb: ['jiangshi', 'bone', 'bonelet', 'bonelet', 'troll'],
};
const CAVE_BOSS = ['batking', 'shiwang', 'bailady', 'bull'];
const CAVE_NAMES = {
  cave: ['Động', 'Quật', 'Nham Động', 'Địa Huyệt'],
  tomb: ['Cổ Mộ', 'Địa Cung', 'Mộ Huyệt', 'Lăng'],
};

export function genRegion(id) {
  const Rg = REGIONS[id],
    B = BIOMES[Rg.biome],
    R = rng(hash(id)),
    W = 220,
    H = 160,
    L = Rg.level,
    cx = W / 2,
    cz = H / 2;
  const { gangs, ids: gangIds, chief } = gangFoes(id);
  // exits: one to each neighbour, on the side of the map it lies on (by the lie of the land)
  const edge = (ang) => {
    const dx = Math.cos(ang),
      dz = Math.sin(ang),
      t = Math.min(
        dx ? (dx > 0 ? W - 10 - cx : 10 - cx) / dx : 1e9,
        dz ? (dz > 0 ? H - 10 - cz : 10 - cz) / dz : 1e9,
      );
    return [cx + dx * t, cz + dz * t];
  };
  const exits = [];
  for (const n of Rg.links) {
    const N = REGIONS[n];
    let ang = Math.atan2(-(N.lat - Rg.lat), N.lon - Rg.lon),
      at = edge(ang);
    for (
      let k = 0;
      k < 8 && exits.some((e) => Math.hypot(e.at[0] - at[0], e.at[1] - at[1]) < 36);
      k++
    ) {
      ang += (k % 2 ? -1 : 1) * 0.35 * (k + 1);
      at = edge(ang);
    }
    const inw = Math.atan2(cz - at[1], cx - at[0]);
    exits.push({
      at: at.map(Math.round),
      to: n,
      name: 'Đến ' + N.name,
      level: N.level,
      back: [Math.round(at[0] + Math.cos(inw) * 5), Math.round(at[1] + Math.sin(inw) * 5)],
    });
  }
  // the town: in from the road towards 龍門 (where one arrives first)
  const home = exits.reduce((a, e) => (REGIONS[e.to].dist < REGIONS[a.to].dist ? e : a), exits[0]);
  const ia = Math.atan2(cz - home.at[1], cx - home.at[0]),
    T = [Math.round(home.at[0] + Math.cos(ia) * 32), Math.round(home.at[1] + Math.sin(ia) * 32)];
  // the dungeon's mouth, and the far end for the chief
  const far = (from, avoid, n = 300) => {
    let best = null,
      bd = -1;
    for (let i = 0; i < n; i++) {
      const x = 24 + R() * (W - 48),
        z = 22 + R() * (H - 44);
      const d = Math.min(
        Math.hypot(x - from[0], z - from[1]),
        ...avoid.map((a) => Math.hypot(x - a[0], z - a[1]) * 1.6),
      );
      if (d > bd) {
        bd = d;
        best = [Math.round(x), Math.round(z)];
      }
    }
    return best;
  };
  const boss = far(
    T,
    exits.map((e) => e.at),
  );
  const mouth = far(
    T,
    [...exits.map((e) => e.at), boss, T].map((p) => p),
    120,
  );
  const kind = B.cave,
    caveId = id + '_cave',
    caveName = Rg.name + ' ' + CAVE_NAMES[kind][Math.floor(R() * 4)];
  exits.push({
    at: mouth,
    to: caveId,
    name: caveName,
    kind,
    level: L + 3,
    back: [mouth[0], mouth[1] + 5],
  });
  // roads: town to the middle to every exit, and to the boss
  const mid = [Math.round(cx + (R() - 0.5) * 30), Math.round(cz + (R() - 0.5) * 24)];
  const road = [T, mid, boss],
    branches = exits.map((e) => [mid, e.back]);
  // areas: spread over the map, the nearer the town the easier
  const zones = [];
  const zn = ['Pha', 'Lâm', 'Cốc', 'Lĩnh', 'Trại', 'Than', 'Nguyên', 'Cương', 'Câu', 'Hiệp'];
  for (let k = 0, t = 0; k < 6 && t < 400; t++) {
    const at = [Math.round(24 + R() * (W - 48)), Math.round(22 + R() * (H - 44))];
    if (
      Math.hypot(at[0] - T[0], at[1] - T[1]) < 34 ||
      Math.hypot(at[0] - boss[0], at[1] - boss[1]) < 22 ||
      zones.some((z) => Math.hypot(z.at[0] - at[0], z.at[1] - at[1]) < 34)
    )
      continue;
    const g = gangIds[k % gangIds.length],
      gang = gangs[k % gangs.length],
      monsters = k % 2 === 0;
    const foes = monsters
      ? [
          B.foes[Math.floor(R() * B.foes.length)],
          B.foes[Math.floor(R() * B.foes.length)],
          B.foes[Math.floor(R() * B.foes.length)],
        ]
      : [g, g, B.foes[Math.floor(R() * B.foes.length)]];
    zones.push({
      name: monsters ? Rg.name.split(' ').at(-1) + ' ' + zn[k % zn.length] : gang.name + ' Địa Bàn',
      at,
      radius: 17 + Math.round(R() * 5),
      level: 0,
      packs: 8,
      size: [3, 5],
      enemies: foes,
      chests: 1 + (k % 2),
      props: monsters ? {} : { tent: 0.2, crate: 0.3 },
    });
    k++;
  }
  zones
    .sort(
      (a, b) =>
        Math.hypot(a.at[0] - T[0], a.at[1] - T[1]) - Math.hypot(b.at[0] - T[0], b.at[1] - T[1]),
    )
    .forEach((z, k) => (z.level = L + Math.floor((k * 4) / Math.max(1, zones.length - 1))));
  // the town's people: who lives here, which sects, the small schools; travellers' talk
  const sects = (Rg.sects || []).map((s) => SECTS[s]),
    main = sects.find((s) => s.rank === 'major') || sects[0];
  const lines = [`Đây là ${Rg.name}${Rg.place ? ', vùng ' + Rg.place : ''}.`];
  for (const S of sects)
    lines.push(
      `${S.name}${S.rank === 'major' ? ' là một trong Thập lục đại phái' : ' là một trong Bát tiểu phái'}, chưởng môn ${S.leader} nổi danh một phương nhờ ${S.art}.`,
    );
  lines.push(
    `Tiểu bang phái quanh vùng: ${gangs.map((g) => g.name).join(', ')}. ${gangs[0].name} hung hãn nhất, kẻ cầm đầu ở tận đầu kia bản đồ.`,
  );
  lines.push(`Nghe nói gần đây có ${caveName}, kẻ vào đó hiếm ai sống sót trở ra.`);
  lines.push(
    'Bấm J mở Giang Hồ Đồ, xem các môn phái thiên hạ, 108 cao thủ trên Giang Hồ Bảng và Danh vọng của ngươi.',
  );
  return {
    id,
    name: Rg.name,
    sub: main ? main.name + ' Sơn Môn' : Rg.place || '',
    level: L,
    seed: hash(id) % 100000,
    size: [W, H],
    region: id,
    ground: { colors: B.colors, road: B.road, noise: 0.045 },
    sky: { ...B.sky, fogNear: 30, fogFar: 72 },
    road,
    roadWidth: 5,
    branches,
    props: B.props,
    town: {
      at: T,
      radius: 14,
      sign: main ? main.name : Rg.place || Rg.name,
      npcs: [
        { id: 'stash', name: 'Kho', role: 'stash', at: [T[0] - 9, T[1] - 2] },
        {
          id: 'shop',
          name: main ? main.name + ' Tri Khách' : 'Chưởng quầy',
          role: 'shop',
          at: [T[0] - 4, T[1] - 6],
          look: {
            sex: R() < 0.5 ? 'male' : 'female',
            hair: 'Hair_Buns',
            body: 'Peasant_Body',
            dye: { body: [1, main ? main.hue : 0.1, 0.6] },
          },
        },
        {
          id: 'smith',
          name: 'Thợ rèn',
          role: 'smith',
          at: [T[0] + 6, T[1] + 6],
          look: {
            sex: 'male',
            hair: 'Hair_Buzzed',
            body: 'Ranger_Body',
            arms: 'Peasant_Arms',
            dye: { body: [2, 0, 1] },
          },
          weapon: 'dao',
        },
        {
          id: 'elder',
          name: main ? main.leader : 'Ông lão',
          role: 'talk',
          at: [T[0] - 6, T[1] + 6],
          look: {
            sex: main && /Sư Thái|Hồng Điệp|Hàn Yên/.test(main.leader) ? 'female' : 'male',
            hair: main && main.weapon === 'none' ? null : 'Hair_Beard',
            body: 'Ranger_Body',
            dye: { body: [1, main ? main.hue : 0.1, 0.8] },
          },
          weapon: main ? main.weapon : null,
          lines,
        },
      ],
    },
    zones,
    champions: 0.22,
    boss: {
      kind: chief,
      at: boss,
      level: L + 5,
      guards: [gangIds[0], gangIds[0], gangIds[1] || gangIds[0]],
      clear: 11,
    },
    exits,
  };
}
export function genDungeon(id) {
  const Rg = REGIONS[id],
    B = BIOMES[Rg.biome],
    R = rng(hash(id + 'cave')),
    kind = B.cave,
    L = Rg.level + 3,
    foes = CAVE_FOES[kind];
  const pick = () => foes[Math.floor(R() * foes.length)],
    gang = smallSchools(id),
    name = REGIONS[id].name;
  return {
    id: id + '_cave',
    name: name + (kind === 'cave' ? ' Động Quật' : ' Cổ Mộ'),
    sub: name + ' · Dưới lòng đất',
    level: L,
    seed: hash(id + 'cave') % 100000,
    style: kind,
    home: id,
    rooms: 12 + Math.floor(R() * 4),
    size: [110 + Math.floor(R() * 20), 80 + Math.floor(R() * 10)],
    ground: {
      colors:
        kind === 'cave'
          ? ['#3a3028', '#2e2620', '#46382c', '#342a22']
          : ['#4a4640', '#403c36', '#54504a', '#3a3630'],
    },
    wall: B.wall || (kind === 'cave' ? 0x6a5846 : 0x7a7468),
    torch: [0xff8a40, 0x60ffa0, 0xa080ff, 0xff6040][Math.floor(R() * 4)],
    sky: {
      bg: 0x050403,
      fog: 0x0a0806,
      fogNear: 14,
      fogFar: 40,
      sun: 0x8090c0,
      sunI: 0.25,
      hemi: [0x8a7a6a, 0x201810, 0.55],
    },
    props:
      kind === 'cave'
        ? { stalag: 0.9, rock: 0.5, bones: 0.5, shroom: 0.6 }
        : { coffin: 0.5, urn: 0.6, bones: 0.6, stele: 0.08 },
    bands: [
      { at: [0.06, 0.5], level: L, packs: 9, size: [3, 5], enemies: [pick(), pick(), pick()] },
      {
        at: [0.45, 0.95],
        level: L + 2,
        packs: 9,
        size: [3, 6],
        enemies: [pick(), pick(), pick(), pick()],
      },
    ],
    champions: 0.28,
    chests: 5,
    boss: {
      kind: CAVE_BOSS[Math.floor(R() * CAVE_BOSS.length)],
      level: L + 4,
      guards: [pick(), pick(), pick()],
    },
    exits: [
      { at: 'entrance', to: id, name: 'Ra ' + (kind === 'cave' ? 'Động' : 'Mộ'), kind: 'out' },
    ],
    gang: gang[0].name,
  };
}
