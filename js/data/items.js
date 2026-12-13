// Item bases, affixes and uniques. A base: its slot, level, damage or defence, value, and for armour the garment it
// shows on the body (the paper doll: what you wear is what you see). Affixes roll on blue (1-2) and yellow (3-4)
// items; a unique is a fixed set of them with its own name. Add bases, affixes or uniques here and they drop.
export const SLOTS = {
  weapon: 'Binh khí',
  head: 'Đầu',
  body: 'Thân',
  acc: 'Vai',
  arms: 'Tay',
  legs: 'Chân',
  feet: 'Giày',
  amulet: 'Hạng liên',
  ring: 'Giới chỉ',
  ring2: 'Giới chỉ 2', // (ô đeo nhẫn thứ hai; món đồ vẫn là slot ring)
  pet: 'Linh thú',
};
export const BASES = {
  jian1: { name: 'Thiết Kiếm', slot: 'weapon', kind: 'jian', dmg: [3, 7], lvl: 1, icon: 'Kiếm' },
  jian2: {
    name: 'Thanh Cương Kiếm',
    slot: 'weapon',
    kind: 'jian',
    dmg: [6, 12],
    lvl: 5,
    icon: 'Kiếm',
  },
  jian3: {
    name: 'Long Tuyền Kiếm',
    slot: 'weapon',
    kind: 'jian',
    dmg: [10, 19],
    lvl: 10,
    icon: 'Kiếm',
  },
  dao1: { name: 'Hoàn Thủ Đao', slot: 'weapon', kind: 'dao', dmg: [4, 8], lvl: 1, icon: 'Đao' },
  dao2: { name: 'Quỷ Đầu Đao', slot: 'weapon', kind: 'dao', dmg: [7, 14], lvl: 6, icon: 'Đao' },
  qiang1: {
    name: 'Bạch Lạp Thương',
    slot: 'weapon',
    kind: 'qiang',
    dmg: [4, 9],
    lvl: 1,
    icon: 'Thương',
  },
  qiang2: {
    name: 'Lê Hoa Thương',
    slot: 'weapon',
    kind: 'qiang',
    dmg: [8, 15],
    lvl: 6,
    icon: 'Thương',
  },
  anqi1: {
    name: 'Liễu Diệp Tiêu',
    slot: 'weapon',
    kind: 'anqi',
    dmg: [2, 6],
    lvl: 1,
    icon: 'Tiêu',
  },
  anqi2: {
    name: 'Thấu Cốt Đinh',
    slot: 'weapon',
    kind: 'anqi',
    dmg: [5, 11],
    lvl: 6,
    icon: 'Tiêu',
  },
  shan1: {
    name: 'Thiết Cốt Phiến',
    slot: 'weapon',
    kind: 'shan',
    dmg: [3, 8],
    lvl: 1,
    icon: 'Phiến',
  },
  shan2: {
    name: 'Huyền Thiết Phiến',
    slot: 'weapon',
    kind: 'shan',
    dmg: [6, 13],
    lvl: 6,
    icon: 'Phiến',
  },
  shan3: {
    name: 'Tử Trúc Phiến',
    slot: 'weapon',
    kind: 'shan',
    dmg: [10, 19],
    lvl: 11,
    icon: 'Phiến',
  },
  jian4: {
    name: 'Hàn Thiết Kiếm',
    slot: 'weapon',
    kind: 'jian',
    dmg: [15, 27],
    lvl: 14,
    icon: 'Kiếm',
  },
  dao3: { name: 'Trảm Mã Đao', slot: 'weapon', kind: 'dao', dmg: [12, 23], lvl: 10, icon: 'Đao' },
  qiang3: {
    name: 'Hổ Đầu Thương',
    slot: 'weapon',
    kind: 'qiang',
    dmg: [12, 24],
    lvl: 10,
    icon: 'Thương',
  },
  anqi3: {
    name: 'Tang Môn Đinh',
    slot: 'weapon',
    kind: 'anqi',
    dmg: [9, 18],
    lvl: 10,
    icon: 'Đinh',
  },
  fist1: {
    name: 'Thiết Quyền Sáo',
    slot: 'weapon',
    kind: 'fist',
    dmg: [3, 7],
    lvl: 1,
    icon: 'Quyền',
  },
  fist2: {
    name: 'Kim Cương Chỉ Hổ',
    slot: 'weapon',
    kind: 'fist',
    dmg: [7, 14],
    lvl: 6,
    icon: 'Quyền',
  },
  fist3: {
    name: 'Phật Quang Quyền Sáo',
    slot: 'weapon',
    kind: 'fist',
    dmg: [12, 22],
    lvl: 11,
    icon: 'Quyền',
  },
  body1: { name: 'Thô Bố Y', slot: 'body', def: [3, 6], lvl: 1, look: 'Peasant_Body', icon: 'Y' },
  body2: { name: 'Bì Giáp', slot: 'body', def: [8, 14], lvl: 4, look: 'Ranger_Body', icon: 'Giáp' },
  body3: {
    name: 'Tỏa Tử Giáp',
    slot: 'body',
    def: [15, 24],
    lvl: 9,
    look: 'Ranger_Body',
    icon: 'Giáp',
  },
  body4: {
    name: 'Huyền Vũ Giáp',
    slot: 'body',
    def: [24, 36],
    lvl: 14,
    look: 'Ranger_Body',
    icon: 'Giáp',
  },
  head1: {
    name: 'Đấu Bồng Mạo',
    slot: 'head',
    def: [2, 4],
    lvl: 1,
    look: 'Ranger_Head_Hood',
    icon: 'Mạo',
  },
  head2: {
    name: 'Thiết Lạp',
    slot: 'head',
    def: [6, 11],
    lvl: 8,
    look: 'Ranger_Head_Hood',
    icon: 'Lạp',
  },
  acc1: {
    name: 'Hộ Kiên',
    slot: 'acc',
    def: [3, 6],
    lvl: 3,
    look: 'Ranger_Acc_Pauldron',
    icon: 'Vai',
  },
  acc2: {
    name: 'Hổ Văn Hộ Kiên',
    slot: 'acc',
    def: [8, 14],
    lvl: 9,
    look: 'Ranger_Acc_Pauldron',
    icon: 'Vai',
  },
  arms1: { name: 'Bố Tụ', slot: 'arms', def: [1, 3], lvl: 1, look: 'Peasant_Arms', icon: 'Tụ' },
  arms2: {
    name: 'Bì Hộ Uyển',
    slot: 'arms',
    def: [3, 6],
    lvl: 3,
    look: 'Ranger_Arms',
    icon: 'Uyển',
  },
  arms3: {
    name: 'Thiết Hộ Tý',
    slot: 'arms',
    def: [7, 12],
    lvl: 9,
    look: 'Ranger_Arms',
    icon: 'Tý',
  },
  legs1: { name: 'Bố Khố', slot: 'legs', def: [2, 4], lvl: 1, look: 'Peasant_Legs', icon: 'Khố' },
  legs2: { name: 'Bì Khố', slot: 'legs', def: [4, 8], lvl: 4, look: 'Ranger_Legs', icon: 'Khố' },
  legs3: {
    name: 'Chiến Quần',
    slot: 'legs',
    def: [9, 15],
    lvl: 9,
    look: 'Ranger_Legs',
    icon: 'Khố',
  },
  feet1: { name: 'Bố Hài', slot: 'feet', def: [1, 3], lvl: 1, look: 'Peasant_Feet', icon: 'Hài' },
  feet2: {
    name: 'Trường Ngoa',
    slot: 'feet',
    def: [3, 6],
    lvl: 4,
    look: 'Ranger_Feet_Boots',
    icon: 'Ngoa',
  },
  feet3: {
    name: 'Thiết Ngoa',
    slot: 'feet',
    def: [7, 12],
    lvl: 9,
    look: 'Ranger_Feet_Boots',
    icon: 'Ngoa',
  },
  amulet: { name: 'Ngọc Bội', slot: 'amulet', lvl: 3, icon: 'Ngọc', noplain: true },
  ring: { name: 'Giới Chỉ', slot: 'ring', lvl: 2, icon: 'Giới', noplain: true },
  // linh thú: không rơi theo đường đồ thường (makeItem bỏ qua slot pet); makePet tạo riêng
  pet: { name: 'Linh Thú', slot: 'pet', lvl: 0, icon: 'Thú', noplain: true, alt: true },
};
// đợt 3: loại đồ cấp cao (cấp 16–42), mỗi bậc mạnh hơn bậc trước ở cùng cấp khoảng 8%
const MORE = {
  jian: [
    [18, 'Thất Tinh Kiếm'],
    [26, 'Thanh Sương Kiếm'],
    [34, 'Xích Tiêu Kiếm'],
    [42, 'Thái A Kiếm'],
  ],
  dao: [
    [18, 'Yển Nguyệt Đao'],
    [26, 'Phá Quân Đao'],
    [34, 'Cửu Hoàn Đao'],
    [42, 'Liệt Nhật Đao'],
  ],
  qiang: [
    [18, 'Phá Trận Thương'],
    [26, 'Bàn Long Thương'],
    [34, 'Lượng Ngân Thương'],
    [42, 'Trấn Thiên Thương'],
  ],
  anqi: [
    [18, 'Mai Hoa Tiêu'],
    [26, 'Truy Hồn Tiêu'],
    [34, 'Tụ Lý Châm', 'Châm'],
    [42, 'Đoạt Mệnh Đinh', 'Đinh'],
  ],
  shan: [
    [18, 'Bạch Ngọc Phiến'],
    [26, 'Hắc Ngọc Phiến'],
    [34, 'Cửu U Phiến'],
    [42, 'Vạn Yêu Phiến'],
  ],
  fist: [
    [18, 'Bích Ngọc Quyền Sáo'],
    [26, 'Hàng Long Chỉ Hổ'],
    [34, 'Kim Cương Quyền Sáo'],
    [42, 'Như Lai Quyền Sáo'],
  ],
  body: [
    [22, 'Ngân Lân Giáp'],
    [30, 'Tỏa Tử Giáp'],
    [40, 'Kim Ti Giáp'],
  ],
  head: [
    [16, 'Hộ Đỉnh Khôi', 'Khôi'],
    [26, 'Tử Kim Quan', 'Quan'],
    [38, 'Long Lân Khôi', 'Khôi'],
  ],
  acc: [
    [18, 'Ngân Hộ Kiên'],
    [30, 'Long Văn Hộ Kiên'],
  ],
  arms: [
    [18, 'Ngân Hộ Tý'],
    [30, 'Long Văn Hộ Tý'],
  ],
  legs: [
    [18, 'Ngân Lân Khố'],
    [30, 'Long Văn Chiến Quần'],
  ],
  feet: [
    [18, 'Truy Phong Ngoa'],
    [30, 'Đạp Vân Ngoa'],
  ],
};
for (const [key, list] of Object.entries(MORE)) {
  const same = (B) => (B.kind ? B.kind === key : B.slot === key);
  let prev = Object.values(BASES)
    .filter(same)
    .sort((a, b) => b.lvl - a.lvl)[0];
  for (const [lvl, name, icon] of list) {
    const k = (1 + Math.max(0, lvl - prev.lvl - 1) * 0.07) * 1.08,
      sc = (r) => [Math.round(r[0] * k), Math.round(r[1] * k)];
    const B = { ...prev, name, lvl, icon: icon || prev.icon };
    if (prev.dmg) B.dmg = sc(prev.dmg);
    if (prev.def) B.def = sc(prev.def);
    BASES[key + lvl] = B;
    prev = B;
  }
}
// đợt 5: dòng đồ thứ hai (alt) có "dòng gốc" riêng, để cùng cấp có nhiều lựa chọn theo lối chơi.
// Sát thương/phòng thủ thấp hơn dòng chính ~5–25%, bù bằng dòng gốc.
const ALT = {
  jian: [
    [22, 'Nhuyễn Ngân Kiếm', { aspd: 12 }],
    [38, 'Lưu Quang Kiếm', { aspd: 15, crit: 3 }],
  ],
  dao: [
    [22, 'Hổ Phách Đao', { critDmg: 20 }],
    [38, 'Huyết Ẩm Đao', { leech: 5, critDmg: 15 }],
  ],
  qiang: [
    [22, 'Xà Mâu', { crit: 5 }],
    [38, 'Phương Thiên Kích', { critDmg: 30 }],
  ],
  anqi: [
    [22, 'Phi Hoàng Thạch', { aspd: 12 }],
    [38, 'Lục Độc Châm', { poisonPct: 25, aspd: 8 }],
  ],
  shan: [
    [22, 'Thiết Vũ Phiến', { summonPct: 15 }],
    [38, 'Thất Bảo Phiến', { manaRegen: 2, summonPct: 15 }],
  ],
  fist: [
    [22, 'Huyền Thiết Thủ', { aspd: 12 }],
    [38, 'Phục Hổ Quyền Sáo', { crit: 5, critDmg: 15 }],
  ],
  // giáp nhẹ: phòng thủ thấp, né tránh và tốc chạy
  body: [
    [16, 'Dạ Hành Y', { dodge: 4, move: 5 }],
    [28, 'Phi Vân Bào', { dodge: 5, move: 6 }],
    [38, 'Thiên Tàm Y', { dodge: 6, move: 8 }],
  ],
  head: [
    [20, 'Phi Yến Cân', { dodge: 3, crit: 2 }],
    [34, 'Thanh Vân Quan', { dodge: 4, crit: 3 }],
  ],
  feet: [
    [22, 'Thảo Thượng Phi', { move: 10, dodge: 3 }],
    [36, 'Lăng Ba Hài', { move: 12, dodge: 4 }],
  ],
  arms: [
    [24, 'Tiễn Thủ Hộ Uyển', { aspd: 8 }],
    [36, 'Bách Chiến Hộ Uyển', { aspd: 10, crit: 2 }],
  ],
};
for (const [key, list] of Object.entries(ALT)) {
  const same = (B) => (B.kind ? B.kind === key : B.slot === key) && !B.alt;
  for (const [lvl, name, imp] of list) {
    // dòng chính gần nhất (≤ cấp này)
    const ref = Object.values(BASES)
      .filter((B) => same(B) && B.lvl <= lvl)
      .sort((a, b) => b.lvl - a.lvl)[0];
    const grow = 1 + Math.max(0, lvl - ref.lvl) * 0.035,
      kd = 0.92 * grow,
      kf = 0.75 * grow, // (giáp nhẹ: phòng thủ thấp hơn hẳn)
      sc = (r, k) => [Math.round(r[0] * k), Math.round(r[1] * k)];
    const B = { ...ref, name, lvl, imp, alt: true };
    if (ref.dmg) B.dmg = sc(ref.dmg, kd);
    if (ref.def) B.def = sc(ref.def, kf);
    BASES[key + lvl + 'b'] = B;
  }
}
// nhẫn, ngọc bội: nhiều loại, mỗi loại một dòng gốc
const JEWEL = [
  ['ring12', 'Huyết Ngọc Giới', 'ring', 12, { leech: 3 }, 'Giới'],
  ['ring20', 'Hàn Thiết Hoàn', 'ring', 20, { crit: 4 }, 'Hoàn'],
  ['ring30', 'Tử Kim Giới', 'ring', 30, { critDmg: 15 }, 'Giới'],
  ['ring38', 'Long Văn Giới', 'ring', 38, { cdr: 5 }, 'Giới'],
  ['amulet10', 'Hộ Thân Ngọc', 'amulet', 10, { lifePct: 5 }, 'Ngọc'],
  ['amulet18', 'Bích Ngọc Bội', 'amulet', 18, { manaRegen: 1 }, 'Ngọc'],
  ['amulet28', 'Tử Ngọc Bội', 'amulet', 28, { regen: 3 }, 'Ngọc'],
  ['amulet38', 'Thiên Châu', 'amulet', 38, { xpPct: 5 }, 'Châu'],
];
for (const [k, name, slot, lvl, imp, icon] of JEWEL)
  BASES[k] = { name, slot, lvl, icon, imp, noplain: true, alt: true };

export const POTIONS = {
  hp: { name: 'Kim Sang Dược', icon: 'Đỏ', heal: 0.45, value: 25 },
  mp: { name: 'Hồi Khí Đan', icon: 'Lam', mana: 0.5, value: 25 },
  tp: { name: 'Hồi Thành Phù', icon: 'Phù', value: 50 },
};
// affixes: [stat, min, max per item level step], where they can roll, prefix or suffix name
export const AFFIX = [
  { id: 'edmg', name: 'Phong Lợi', pre: true, slots: ['weapon'], stat: 'dmgPct', r: [15, 40] },
  { id: 'fire', name: 'Xích Diệm', pre: true, slots: ['weapon'], stat: 'fire', r: [2, 6] },
  {
    id: 'leech',
    name: 'Ẩm Huyết',
    pre: true,
    slots: ['weapon', 'ring', 'amulet'],
    stat: 'leech',
    r: [3, 7],
  },
  { id: 'aspd', name: 'Tấn Tiệp', pre: true, slots: ['weapon', 'arms'], stat: 'aspd', r: [10, 20] },
  {
    id: 'edef',
    name: 'Kiên Cố',
    pre: true,
    slots: ['body', 'head', 'acc', 'arms', 'legs', 'feet'],
    stat: 'defPct',
    r: [20, 50],
  },
  {
    id: 'life',
    name: 'Sinh Mệnh',
    slots: ['body', 'head', 'acc', 'legs', 'amulet', 'ring', 'feet'],
    stat: 'life',
    r: [8, 24],
  },
  {
    id: 'mana',
    name: 'Nội Khí',
    // (13/12: Nội lực là dòng ngẫu nhiên, mọi ô trang bị đều ra được)
    slots: ['head', 'amulet', 'ring', 'weapon', 'body', 'acc', 'arms', 'legs', 'feet'],
    stat: 'mana',
    r: [6, 18],
  },
  {
    id: 'str',
    name: 'Mãnh Hổ',
    slots: ['weapon', 'arms', 'ring', 'amulet', 'body'],
    stat: 'str',
    r: [2, 6],
  },
  {
    id: 'dex',
    name: 'Linh Hầu',
    slots: ['weapon', 'feet', 'ring', 'amulet', 'arms'],
    stat: 'dex',
    r: [2, 6],
  },
  {
    id: 'vit',
    name: 'Man Ngưu',
    slots: ['body', 'legs', 'ring', 'amulet', 'acc'],
    stat: 'vit',
    r: [2, 6],
  },
  { id: 'ene', name: 'Tiên Hạc', slots: ['head', 'amulet', 'ring'], stat: 'ene', r: [2, 6] },
  { id: 'move', name: 'Tật Phong', slots: ['feet'], stat: 'move', r: [10, 20] },
  { id: 'regen', name: 'Hồi Xuân', slots: ['amulet', 'ring', 'body'], stat: 'regen', r: [1, 3] },
  { id: 'find', name: 'Tầm Bảo', slots: ['amulet', 'ring', 'head'], stat: 'find', r: [10, 30] },
  {
    id: 'allsk',
    name: 'Tông Sư',
    pre: true,
    slots: ['amulet', 'weapon', 'head'],
    stat: 'allSkills',
    r: [1, 1],
    flat: true,
    rare: 0.25,
  },
  {
    id: 'crit',
    name: 'Trí Mệnh',
    pre: true,
    slots: ['weapon', 'ring', 'amulet', 'arms'],
    stat: 'crit',
    r: [3, 7],
  },
  {
    id: 'dodge',
    name: 'Phiêu Dật',
    pre: true,
    slots: ['feet', 'body', 'acc', 'legs'],
    stat: 'dodge',
    r: [2, 4],
    flat: true,
  },
  {
    id: 'block',
    name: 'Đồng Tường',
    pre: true,
    slots: ['body', 'acc', 'arms'],
    stat: 'block',
    r: [2, 5],
    flat: true,
  },
  {
    id: 'mreg',
    name: 'Tĩnh Tâm',
    slots: ['amulet', 'ring', 'head', 'body'],
    stat: 'manaRegen',
    r: [1, 3],
    flat: true,
  },
  {
    id: 'summ',
    name: 'Ngự Yêu',
    slots: ['amulet', 'head', 'weapon'],
    stat: 'summonPct',
    kinds: ['shan'], // (trên binh khí: chỉ loại này)
    r: [10, 25],
  },
  {
    id: 'pois',
    name: 'Kịch Độc',
    pre: true,
    slots: ['weapon', 'ring', 'arms'],
    stat: 'poisonPct',
    kinds: ['anqi'], // (trên binh khí: chỉ loại này)
    r: [8, 20],
  },
  {
    id: 'burn',
    name: 'Phần Thiêu',
    pre: true,
    slots: ['weapon', 'ring', 'amulet'],
    stat: 'burnPct',
    kinds: ['qiang'], // (trên binh khí: chỉ loại này)
    r: [8, 20],
  },
  { id: 'frost', name: 'Hàn Băng', pre: true, slots: ['weapon'], stat: 'frostDmg', r: [2, 6] },
  {
    id: 'lifep',
    name: 'Trường Sinh',
    slots: ['body', 'amulet', 'legs'],
    stat: 'lifePct',
    r: [3, 8],
    flat: true,
  },
  // đợt 3: dòng chỉ số mới
  {
    id: 'critd',
    name: 'Đoạt Mệnh',
    pre: true,
    slots: ['weapon', 'amulet', 'ring', 'head'],
    stat: 'critDmg',
    r: [8, 20],
  },
  {
    id: 'cdr',
    name: 'Tật Phong',
    slots: ['head', 'amulet', 'ring', 'arms'],
    stat: 'cdr',
    r: [3, 7],
    flat: true,
    rare: 0.5,
  },
  {
    id: 'thorn',
    name: 'Kinh Cức',
    slots: ['body', 'acc', 'arms', 'legs'],
    stat: 'thorns',
    r: [2, 6],
  },
  {
    id: 'xp',
    name: 'Ngộ Đạo',
    slots: ['amulet', 'ring', 'head'],
    stat: 'xpPct',
    r: [3, 8],
    flat: true,
    rare: 0.4,
  },
  {
    id: 'khill',
    name: 'Thôn Phệ',
    pre: true,
    slots: ['weapon', 'ring', 'amulet'],
    stat: 'killHeal',
    r: [1, 2],
    flat: true,
    rare: 0.5,
  },
  {
    id: 'cost',
    name: 'Tĩnh Tâm',
    slots: ['amulet', 'ring', 'head'],
    stat: 'costCut',
    r: [4, 9],
    flat: true,
  },
  // đợt 6 (12/12): dòng chỉ số mới
  {
    id: 'luk',
    name: 'Phúc Tinh',
    slots: ['ring', 'amulet', 'head', 'feet', 'acc'],
    stat: 'luk',
    r: [2, 6],
  },
  {
    id: 'allst',
    name: 'Toàn Năng',
    pre: true,
    slots: ['amulet', 'ring', 'body'],
    stat: 'allStat',
    r: [1, 3],
    rare: 0.4,
  },
  {
    id: 'goldp',
    name: 'Chiêu Tài',
    slots: ['ring', 'amulet', 'head', 'feet'],
    stat: 'goldPct',
    r: [10, 30],
    flat: true,
  },
  {
    id: 'mleech',
    name: 'Hấp Tinh',
    pre: true,
    slots: ['weapon', 'ring', 'arms'],
    stat: 'manaLeech',
    r: [1, 3],
    flat: true,
  },
  {
    id: 'dr',
    name: 'Bất Hoại',
    pre: true,
    slots: ['body', 'acc', 'legs', 'head'],
    stat: 'dr',
    r: [2, 5],
    flat: true,
    rare: 0.5,
  },
  {
    id: 'pierce',
    name: 'Phá Giáp',
    pre: true,
    slots: ['weapon', 'arms', 'ring'],
    stat: 'pierce',
    r: [8, 20],
    flat: true,
  },
];
// đợt 5: dòng ĐẶC HIỆU, kích hoạt khi đánh/bị đánh/hạ địch. Mỗi món tối đa 1 dòng; chỉ đồ Vàng (35%) và Lam (8%) mới có.
// (giá trị cố định, không lớn theo cấp)
export const PROCS = [
  {
    id: 'p_chain',
    name: 'Lôi Động',
    slots: ['weapon', 'arms', 'ring'],
    stat: 'chainPct',
    r: [8, 15],
  },
  {
    id: 'p_echo',
    name: 'Truy Ảnh',
    slots: ['weapon', 'arms', 'amulet'],
    stat: 'echoPct',
    r: [8, 15],
  },
  {
    id: 'p_exec',
    name: 'Đoạn Mệnh',
    slots: ['weapon', 'ring', 'head'],
    stat: 'execPct',
    r: [15, 30],
  },
  {
    id: 'p_boss',
    name: 'Trảm Tướng',
    slots: ['weapon', 'ring', 'amulet'],
    stat: 'bossPct',
    r: [12, 25],
  },
  {
    id: 'p_free',
    name: 'Vô Tướng',
    slots: ['amulet', 'head', 'ring'],
    stat: 'freeCast',
    r: [6, 12],
  },
  {
    id: 'p_blast',
    name: 'Huyết Bạo',
    slots: ['weapon', 'amulet', 'legs'],
    stat: 'corpseBlast',
    r: [10, 20],
  },
  {
    id: 'p_guard',
    name: 'Kim Chung',
    slots: ['body', 'acc', 'amulet'],
    stat: 'guardPct',
    r: [12, 22],
  },
  {
    id: 'p_nova',
    name: 'Hàn Băng',
    slots: ['body', 'head', 'legs', 'acc'],
    stat: 'novaPct',
    r: [8, 15],
  },
  {
    id: 'p_dmana',
    name: 'Phiêu Hồn',
    slots: ['feet', 'legs', 'acc'],
    stat: 'dodgeMana',
    r: [3, 6],
  },
].map((a) => ({ ...a, flat: true, proc: true }));
export const PROC_STATS = new Set(PROCS.map((a) => a.stat));

export const STATS = {
  dmgPct: 'Sát thương +{v}%',
  fire: 'Thêm sát thương Hỏa diệm +{v}',
  leech: 'Hút máu {v}%',
  aspd: 'Tốc độ đánh +{v}%',
  defPct: 'Phòng thủ +{v}%',
  life: 'Sinh lực +{v}',
  mana: 'Nội lực +{v}',
  str: 'Sức mạnh +{v}',
  dex: 'Thân pháp +{v}',
  vit: 'Căn cốt +{v}',
  ene: 'Nội lực tối đa +{v}'.replace(' tối đa', ''),
  move: 'Tốc độ chạy +{v}%',
  regen: 'Hồi {v} sinh lực mỗi giây',
  find: 'Tìm báu +{v}%',
  def: 'Phòng thủ +{v}',
  dmg: 'Sát thương +{v}',
  allSkills: 'Mọi võ học +{v} tầng',
  crit: 'Chí mạng +{v}%',
  dodge: 'Né tránh +{v}%',
  block: 'Đỡ đòn +{v}%',
  manaRegen: 'Hồi {v} nội lực mỗi giây',
  summonPct: 'Uy lực linh thú +{v}%',
  poisonPct: 'Sát thương độc +{v}%',
  burnPct: 'Sát thương thiêu đốt +{v}%',
  frostDmg: 'Thêm sát thương Hàn băng +{v}',
  lifePct: 'Sinh lực +{v}%',
  critDmg: 'Sát thương chí mạng +{v}%',
  cdr: 'Giảm hồi chiêu {v}%',
  thorns: 'Phản đòn {v} sát thương',
  xpPct: 'Kinh nghiệm +{v}%',
  killHeal: 'Hạ địch hồi {v}% sinh lực',
  costCut: 'Giảm tiêu hao nội lực {v}%',
  luk: 'May mắn +{v}',
  allStat: 'Mọi thuộc tính +{v}',
  goldPct: 'Lượng bạc nhặt được +{v}%',
  manaLeech: 'Hút nội lực {v}%',
  dr: 'Giảm sát thương nhận {v}%',
  pierce: 'Phá giáp: bỏ qua {v}% giáp của địch',
  // (chỉ có ở hiệu ứng bộ đồ)
  comboPct: 'Liên chiêu: chiêu nối sau mạnh thêm {v}%',
  stackDmg: 'Mỗi đòn trúng liên tiếp +{v}% sát thương (tối đa 10 lần)',
  burnBlast: 'Địch đang cháy chết thì nổ ({v}% sát thương)',
  poisonSpread: 'Địch trúng độc chết thì độc lây {v}%',
  extraProj: 'Chiêu phóng có {v}% bắn thêm đạo',
  blockHeal: 'Đỡ đòn hồi {v}% sinh lực',
  lowDr: 'Máu dưới 35%: giảm {v}% sát thương nhận',
  stunDmg: 'Đánh địch đang choáng +{v}% sát thương',
  allyDmg: 'Mỗi linh thú đang sống +{v}% sát thương',
  killRush: 'Hạ địch: tốc đánh +{v}% trong 4 giây',
  nextCrit: 'Dùng chiêu: {v}% đòn sau chắc chí mạng',
  // đặc hiệu
  chainPct: 'Lôi Động: {v}% đòn trúng phóng sét lan 3 địch gần (50% sát thương)',
  echoPct: 'Truy Ảnh: {v}% đòn trúng đánh thêm một đòn (60%)',
  execPct: 'Đoạn Mệnh: địch dưới 30% máu chịu thêm {v}% sát thương',
  bossPct: 'Trảm Tướng: +{v}% sát thương lên thủ lĩnh và tinh anh',
  freeCast: 'Vô Tướng: {v}% dùng chiêu không tốn nội lực',
  corpseBlast: 'Huyết Bạo: hạ địch {v}% nổ xác (80% sát thương quanh 3 trượng)',
  guardPct: 'Kim Chung: máu dưới 40% tạo khiên {v}% sinh lực (20 giây một lần)',
  novaPct: 'Hàn Băng: bị đánh {v}% đóng băng địch quanh mình 1,2 giây',
  dodgeMana: 'Phiêu Hồn: né được đòn hồi {v} nội lực',
};
STATS.ene = 'Tu vi nội lực +{v}';
// yellow item names: two random syllables and a word for the kind of thing
export const RARE_A = [
  'Huyết',
  'Ảnh',
  'Hàn',
  'Cuồng',
  'Huyền',
  'U',
  'Xích',
  'Sương',
  'Lôi',
  'Quỷ',
  'Thiên',
  'Cô',
  'Tàn',
  'Đoạn',
  'Phong',
  'Long',
];
export const RARE_B = {
  weapon: ['Phong', 'Nhận', 'Nha', 'Khiếu', 'Minh'],
  body: ['Giáp', 'Y', 'Bào'],
  head: ['Quan', 'Mạo', 'Cân'],
  acc: ['Vai', 'Dực'],
  arms: ['Uyển', 'Trảo'],
  legs: ['Khố', 'Thường'],
  feet: ['Lý', 'Ngoa'],
  amulet: ['Bội', 'Bích'],
  ring: ['Giới', 'Hoàn'],
};
export const UNIQUES = [
  {
    name: 'Long Môn Kiếm',
    base: 'jian2',
    mods: { dmgPct: 60, str: 8, leech: 6, fire: 5 },
    dye: [1, 0.12, 1],
  },
  { name: 'Bá Vương Thương', base: 'qiang2', mods: { dmgPct: 70, vit: 10, aspd: 15 } },
  { name: 'Bạo Vũ Lê Hoa Châm', base: 'anqi2', mods: { dmgPct: 55, dex: 10, aspd: 20 } },
  { name: 'Kim Lũ Y', base: 'body2', mods: { defPct: 80, life: 40, regen: 3 }, dye: [1, 0.13, 1] },
  {
    name: 'Đạp Tuyết Vô Ngân',
    base: 'feet2',
    mods: { move: 30, dex: 8, defPct: 40 },
    dye: [3, 0, 1],
  },
  {
    name: 'Ngưu Ma Giác',
    base: 'head1',
    mods: { life: 50, str: 10, defPct: 60 },
    dye: [1, 0.02, 1],
  },
  { name: 'Hòa Thị Bích', base: 'amulet', mods: { life: 30, mana: 30, find: 40, ene: 8 } },
  {
    name: 'Hàn Giang Tuyết',
    base: 'jian3',
    mods: { allSkills: 1, frostDmg: 8, manaRegen: 2, dmgPct: 50 },
    dye: [3, 0, 1],
  },
  {
    name: 'Lãnh Nguyệt Thương',
    base: 'qiang3',
    mods: { fire: 9, burnPct: 40, aspd: 15, dmgPct: 60 },
  },
  {
    name: 'Tụ Tiễn của Đồ Thiên Thu',
    base: 'anqi3',
    mods: { allSkills: 1, poisonPct: 45, dex: 12, crit: 8 },
  },
  {
    name: 'Long Môn Đao của Dịch Duệ',
    base: 'dao3',
    mods: { dmgPct: 80, leech: 8, block: 6, str: 10 },
  },
  {
    name: 'Phật Châu của Khổ Thiền',
    base: 'amulet',
    mods: { allSkills: 1, lifePct: 10, regen: 4, defPct: 30 },
  },
  {
    name: 'Ngự Yêu Phiến của Mặc Vô Nhai',
    base: 'shan3',
    mods: { allSkills: 1, summonPct: 50, ene: 12, manaRegen: 2 },
  },
  { name: 'Kim Cương Bất Hoại', base: 'fist2', mods: { crit: 10, str: 12, aspd: 20, dmgPct: 60 } },
  {
    name: 'Bức Vương Chi Dực',
    base: 'acc2',
    mods: { dodge: 8, move: 20, dex: 8 },
    dye: [1, 0.78, 0.7],
  },
  {
    name: 'Thi Vương Quan',
    base: 'head2',
    mods: { life: 70, lifePct: 8, defPct: 60 },
    dye: [1, 0.12, 1],
  },
  {
    name: 'Bạch Cốt Thủ Trạc',
    base: 'ring',
    mods: { manaRegen: 3, ene: 10, poisonPct: 20, mana: 25 },
  },
  {
    name: 'Chiến Quần của Hắc Phong Trại Chủ',
    base: 'legs3',
    mods: { vit: 12, block: 6, defPct: 70 },
    dye: [2, 0, 1],
  },
  { name: 'Huyết Đao', base: 'dao2', mods: { leech: 10, dmgPct: 55, crit: 6 }, dye: [1, 0, 1] },
  // đợt 3: đồ Hoàng kim cấp cao, dùng dòng chỉ số mới (chỉ rơi khi đủ cấp)
  {
    name: 'Băng Phách Hàn Quang',
    base: 'jian26',
    mods: { critDmg: 40, frostDmg: 8, cdr: 8, dmgPct: 60 },
  },
  {
    name: 'Liệt Hỏa Bàn Long',
    base: 'qiang26',
    mods: { burnPct: 40, fire: 8, killHeal: 2, dmgPct: 60 },
  },
  {
    name: 'Truy Hồn Đoạt Phách',
    base: 'anqi26',
    mods: { poisonPct: 40, critDmg: 30, crit: 6, dex: 10 },
  },
  {
    name: 'Phá Quân Cuồng Đao',
    base: 'dao26',
    mods: { dmgPct: 70, thorns: 20, block: 6, killHeal: 2 },
  },
  {
    name: 'Hàng Long Thần Quyền',
    base: 'fist26',
    mods: { dmgPct: 60, critDmg: 30, str: 10, lifePct: 8 },
  },
  {
    name: 'Vạn Quỷ Triều Phiến',
    base: 'shan26',
    mods: { summonPct: 45, cdr: 10, ene: 12, allSkills: 1 },
  },
  {
    name: 'Tỏa Tử Kim Giáp',
    base: 'body30',
    mods: { defPct: 80, thorns: 25, lifePct: 10, regen: 3 },
    dye: [1, 0.12, 1],
  },
  { name: 'Tử Vi Tinh Quan', base: 'head26', mods: { cdr: 10, costCut: 10, mana: 30, ene: 8 } },
  { name: 'Thiên Cơ Hoàn', base: 'ring', mods: { xpPct: 12, find: 40, crit: 5, critDmg: 20 } },
  { name: 'Hộ Tâm Ngọc', base: 'amulet', mods: { killHeal: 3, lifePct: 10, block: 5, regen: 4 } },
  {
    name: 'Đạp Vân Thần Ngoa',
    base: 'feet30',
    mods: { move: 30, dodge: 6, cdr: 6, dex: 10 },
    dye: [3, 0, 1],
  },
  { name: 'Thiết Thủ Thần Tý', base: 'arms30', mods: { aspd: 20, critDmg: 25, crit: 6, str: 8 } },
  // đợt 5: đồ Hoàng kim mang đặc hiệu (mạnh hơn dòng đặc hiệu ngẫu nhiên)
  { name: 'Lôi Thần Kiếm', base: 'jian18', mods: { chainPct: 22, dmgPct: 50, crit: 5 } },
  { name: 'Đoạn Hồn Bá Đao', base: 'dao18', mods: { execPct: 45, dmgPct: 55, leech: 4 } },
  { name: 'Truy Phong Thương', base: 'qiang18', mods: { echoPct: 22, aspd: 15, dmgPct: 45 } },
  { name: 'Vô Ảnh Châm', base: 'anqi18', mods: { freeCast: 18, crit: 6, poisonPct: 30 } },
  { name: 'Hỗn Nguyên Phiến', base: 'shan18', mods: { corpseBlast: 28, summonPct: 40, ene: 10 } },
  { name: 'La Hán Kim Thủ', base: 'fist18', mods: { novaPct: 18, dmgPct: 50, vit: 10 } },
  {
    name: 'Kim Chung Tráo',
    base: 'body22',
    mods: { guardPct: 32, defPct: 70, vit: 10 },
    dye: [1, 0.12, 1],
  },
  {
    name: 'Hàn Băng Khôi',
    base: 'head16',
    mods: { novaPct: 18, life: 60, frostDmg: 6 },
    dye: [3, 0, 1],
  },
  { name: 'Phiêu Hồn Ngoa', base: 'feet18', mods: { dodgeMana: 8, dodge: 6, move: 25 } },
  { name: 'Trảm Tướng Giới', base: 'ring20', mods: { bossPct: 35, crit: 5, critDmg: 20 } },
  { name: 'Huyết Bạo Bội', base: 'amulet18', mods: { corpseBlast: 25, killHeal: 2, lifePct: 8 } },
  { name: 'Lôi Âm Thủ Trạc', base: 'arms18', mods: { chainPct: 16, aspd: 15, dex: 8 } },
];

// đợt 3: bộ đồ theo phái (màu lục). Mặc 2 món / 4 món cùng bộ được thêm hiệu ứng.
// Binh khí trong bộ chỉ phái đó dùng được; áo, mũ, nhẫn ai cũng mặc được.
export const SETS = {
  jian: {
    name: 'Hàn Giang Tuyết Y',
    dye: [3, 0, 1],
    pieces: [
      {
        slot: 'weapon',
        base: 'jian1',
        name: 'Hàn Giang Tuyết Kiếm',
        mods: { dmgPct: 40, frostDmg: 4 },
      },
      { slot: 'body', base: 'body1', name: 'Hàn Giang Tuyết Bào', mods: { defPct: 35, dex: 5 } },
      { slot: 'head', base: 'head1', name: 'Hàn Giang Tuyết Lạp', mods: { crit: 4, mana: 12 } },
      { slot: 'ring', base: 'ring', name: 'Hàn Giang Tuyết Giới', mods: { critDmg: 15, dex: 4 } },
    ],
    stem: 'Hàn Giang Tuyết',
    theme: ['dex', 'crit', 'critDmg'],
    bonus: {
      2: { crit: 8, critDmg: 20 },
      4: { comboPct: 15, allSkills: 1 },
      6: { dex: 20, aspd: 12 },
      8: { nextCrit: 15, critDmg: 40 },
      10: { allSkills: 1, dmgPct: 50, echoPct: 12 },
    },
  },
  qiang: {
    name: 'Bạo Long Chiến Giáp',
    dye: [1, 0.03, 1],
    pieces: [
      {
        slot: 'weapon',
        base: 'qiang1',
        name: 'Bạo Long Chiến Thương',
        mods: { dmgPct: 40, fire: 4 },
      },
      { slot: 'body', base: 'body1', name: 'Bạo Long Chiến Giáp', mods: { defPct: 35, str: 5 } },
      { slot: 'head', base: 'head1', name: 'Bạo Long Chiến Khôi', mods: { life: 18, str: 4 } },
      { slot: 'ring', base: 'ring', name: 'Bạo Long Hỏa Hoàn', mods: { burnPct: 15, aspd: 8 } },
    ],
    stem: 'Bạo Long',
    theme: ['str', 'burnPct', 'aspd'],
    bonus: {
      2: { burnPct: 30, aspd: 10 },
      4: { stackDmg: 2, burnBlast: 40 },
      6: { str: 20, lifePct: 10 },
      8: { burnPct: 50, chainPct: 10 },
      10: { allSkills: 1, dmgPct: 50, bossPct: 25 },
    },
  },
  anqi: {
    name: 'U Minh Ám Y',
    dye: [1, 0.3, 0.6],
    pieces: [
      {
        slot: 'weapon',
        base: 'anqi1',
        name: 'U Minh Ám Tiêu',
        mods: { dmgPct: 40, poisonPct: 10 },
      },
      { slot: 'body', base: 'body1', name: 'U Minh Ám Y', mods: { defPct: 35, dex: 5 } },
      { slot: 'head', base: 'head1', name: 'U Minh Quỷ Diện', mods: { crit: 4, dex: 4 } },
      {
        slot: 'ring',
        base: 'ring',
        name: 'U Minh Độc Giới',
        mods: { poisonPct: 15, manaRegen: 1 },
      },
    ],
    stem: 'U Minh',
    theme: ['dex', 'poisonPct', 'crit'],
    bonus: {
      2: { poisonPct: 30, crit: 5 },
      4: { poisonSpread: 30, extraProj: 15 },
      6: { dex: 20, critDmg: 30 },
      8: { poisonPct: 50, extraProj: 15 },
      10: { allSkills: 1, dmgPct: 50, execPct: 25 },
    },
  },
  dao: {
    name: 'Long Môn Đao Khách',
    dye: [1, 0.08, 0.7],
    pieces: [
      { slot: 'weapon', base: 'dao1', name: 'Long Môn Khách Đao', mods: { dmgPct: 40, leech: 3 } },
      { slot: 'body', base: 'body1', name: 'Long Môn Khách Giáp', mods: { defPct: 40, vit: 5 } },
      { slot: 'head', base: 'head1', name: 'Long Môn Khách Lạp', mods: { life: 20, vit: 4 } },
      { slot: 'ring', base: 'ring', name: 'Long Môn Khách Hoàn', mods: { block: 3, str: 4 } },
    ],
    stem: 'Long Môn Khách',
    theme: ['vit', 'block', 'lifePct'],
    bonus: {
      2: { block: 6, lifePct: 8 },
      4: { blockHeal: 3, lowDr: 20 },
      6: { vit: 20, block: 6 },
      8: { leech: 4, thorns: 30 },
      10: { allSkills: 1, dmgPct: 50, dr: 10 },
    },
  },
  quan: {
    name: 'Kim Cương Pháp Y',
    dye: [1, 0.12, 1],
    pieces: [
      { slot: 'weapon', base: 'fist1', name: 'Kim Cương Pháp Sáo', mods: { dmgPct: 40, str: 4 } },
      { slot: 'body', base: 'body1', name: 'Kim Cương Cà Sa', mods: { defPct: 35, vit: 5 } },
      { slot: 'head', base: 'head1', name: 'Kim Cương Giới Đầu', mods: { life: 18, regen: 1 } },
      { slot: 'ring', base: 'ring', name: 'Kim Cương Phật Châu', mods: { lifePct: 4, str: 4 } },
    ],
    stem: 'Kim Cương',
    theme: ['str', 'vit', 'regen'],
    bonus: {
      2: { lifePct: 10, regen: 3 },
      4: { stunDmg: 30, killHeal: 2 },
      6: { str: 20, vit: 15 },
      8: { stunDmg: 30, killHeal: 2 },
      10: { allSkills: 1, dmgPct: 50, guardPct: 25 },
    },
  },
  yao: {
    name: 'Vạn Yêu Pháp Bào',
    dye: [1, 0.78, 0.8],
    pieces: [
      {
        slot: 'weapon',
        base: 'shan1',
        name: 'Vạn Yêu Pháp Phiến',
        mods: { summonPct: 20, ene: 4 },
      },
      { slot: 'body', base: 'body1', name: 'Vạn Yêu Pháp Bào', mods: { defPct: 35, ene: 5 } },
      { slot: 'head', base: 'head1', name: 'Vạn Yêu Pháp Quan', mods: { mana: 15, summonPct: 10 } },
      { slot: 'ring', base: 'ring', name: 'Vạn Yêu Linh Giới', mods: { manaRegen: 1, dex: 4 } },
    ],
    stem: 'Vạn Yêu',
    theme: ['ene', 'summonPct', 'manaRegen'],
    bonus: {
      2: { summonPct: 30, manaRegen: 2 },
      4: { allyDmg: 3, killRush: 15 },
      6: { ene: 20, summonPct: 30 },
      8: { allyDmg: 2, manaRegen: 4 },
      10: { allSkills: 1, summonPct: 60, killRush: 20 },
    },
  },
  // đợt 6 (12/12): bộ chung, phái nào cũng mặc được (không có binh khí), rơi từ cấp `min`
  thiet: {
    any: true,
    min: 10,
    name: 'Thiết Huyết Chiến Giáp',
    dye: [1, 0.02, 0.55],
    pieces: [
      { slot: 'body', base: 'body1', name: 'Thiết Huyết Giáp', mods: { defPct: 40, vit: 5 } },
      { slot: 'legs', base: 'legs1', name: 'Thiết Huyết Khố', mods: { life: 20, dr: 2 } },
      { slot: 'arms', base: 'arms1', name: 'Thiết Huyết Hộ Uyển', mods: { block: 3, thorns: 4 } },
      { slot: 'feet', base: 'feet1', name: 'Thiết Huyết Chiến Ngoa', mods: { vit: 5, move: 10 } },
    ],
    stem: 'Thiết Huyết',
    theme: ['vit', 'thorns', 'dr'],
    bonus: {
      2: { lifePct: 10, dr: 5 },
      4: { thorns: 25, lowDr: 15, blockHeal: 2 },
      6: { vit: 25, block: 6 },
      8: { lifePct: 15, guardPct: 20 },
      10: { dr: 10, thorns: 60, allSkills: 1 },
    },
  },
  phong: {
    any: true,
    min: 15,
    name: 'Phong Hành Khách',
    dye: [1, 0.45, 0.8],
    pieces: [
      { slot: 'feet', base: 'feet1', name: 'Phong Hành Ngoa', mods: { move: 18, dex: 5 } },
      { slot: 'legs', base: 'legs1', name: 'Phong Hành Khố', mods: { dodge: 3, life: 14 } },
      { slot: 'acc', base: 'acc1', name: 'Phong Hành Phi Phong', mods: { dodge: 3, luk: 5 } },
      { slot: 'ring', base: 'ring', name: 'Phong Hành Giới', mods: { aspd: 10, dex: 4 } },
    ],
    stem: 'Phong Hành',
    theme: ['dex', 'dodge', 'move'],
    bonus: {
      2: { move: 15, dodge: 5 },
      4: { killRush: 20, aspd: 12, dodgeMana: 4 },
      6: { dex: 25, move: 10 },
      8: { dodge: 8, echoPct: 10 },
      10: { aspd: 25, allSkills: 1, dmgPct: 30 },
    },
  },
  kim: {
    any: true,
    min: 20,
    name: 'Kim Ngọc Mãn Đường',
    dye: [2, 0.12, 1],
    pieces: [
      { slot: 'amulet', base: 'amulet', name: 'Kim Ngọc Bội', mods: { find: 25, luk: 5 } },
      { slot: 'ring', base: 'ring', name: 'Kim Ngọc Giới', mods: { goldPct: 20, luk: 4 } },
      { slot: 'head', base: 'head1', name: 'Kim Ngọc Quan', mods: { find: 20, life: 14 } },
      { slot: 'acc', base: 'acc1', name: 'Kim Ngọc Phi Phong', mods: { goldPct: 20, defPct: 30 } },
    ],
    stem: 'Kim Ngọc',
    theme: ['luk', 'find', 'goldPct'],
    bonus: {
      2: { find: 40, goldPct: 30 },
      4: { xpPct: 10, luk: 20 },
      6: { find: 60, goldPct: 50 },
      8: { luk: 30, xpPct: 10 },
      10: { find: 100, allStat: 10, allSkills: 1 },
    },
  },
  tinh: {
    any: true,
    min: 25,
    name: 'Tinh Tú Đạo Bào',
    dye: [1, 0.66, 0.6],
    pieces: [
      { slot: 'head', base: 'head1', name: 'Tinh Tú Quan', mods: { mana: 16, ene: 5 } },
      { slot: 'body', base: 'body1', name: 'Tinh Tú Đạo Bào', mods: { defPct: 35, costCut: 5 } },
      { slot: 'amulet', base: 'amulet', name: 'Tinh Tú Bội', mods: { manaRegen: 2, ene: 5 } },
      { slot: 'arms', base: 'arms1', name: 'Tinh Tú Thủ Trạc', mods: { cdr: 4, manaLeech: 2 } },
    ],
    stem: 'Tinh Tú',
    theme: ['ene', 'cdr', 'costCut'],
    bonus: {
      2: { manaRegen: 3, costCut: 8 },
      4: { cdr: 10, freeCast: 10, allSkills: 1 },
      6: { ene: 25, mana: 60 },
      8: { manaLeech: 3, cdr: 8 },
      10: { allSkills: 2, freeCast: 10 },
    },
  },
  sat: {
    any: true,
    min: 30,
    name: 'Sát Thần Huyết Ảnh',
    dye: [1, 0.97, 0.5],
    pieces: [
      { slot: 'arms', base: 'arms1', name: 'Sát Thần Thủ Sáo', mods: { aspd: 10, pierce: 10 } },
      { slot: 'ring', base: 'ring', name: 'Sát Thần Huyết Giới', mods: { crit: 4, critDmg: 15 } },
      { slot: 'amulet', base: 'amulet', name: 'Sát Thần Huyết Bội', mods: { dmgPct: 20, str: 5 } },
      { slot: 'legs', base: 'legs1', name: 'Sát Thần Chiến Khố', mods: { life: 16, crit: 3 } },
    ],
    stem: 'Sát Thần',
    theme: ['str', 'crit', 'pierce'],
    bonus: {
      2: { crit: 6, critDmg: 25 },
      4: { pierce: 25, execPct: 20, bossPct: 15 },
      6: { str: 25, critDmg: 30 },
      8: { chainPct: 12, crit: 6 },
      10: { dmgPct: 60, allSkills: 1, echoPct: 10 },
    },
  },
  thien: {
    any: true,
    min: 38,
    name: 'Thiên Ma Giải Thể',
    dye: [1, 0.85, 0.35],
    pieces: [
      { slot: 'body', base: 'body1', name: 'Thiên Ma Huyền Y', mods: { defPct: 45, allStat: 3 } },
      { slot: 'head', base: 'head1', name: 'Thiên Ma Quan', mods: { life: 20, allStat: 2 } },
      { slot: 'feet', base: 'feet1', name: 'Thiên Ma Ngoa', mods: { move: 15, allStat: 2 } },
      { slot: 'amulet', base: 'amulet', name: 'Thiên Ma Xá Lợi', mods: { dmgPct: 20, lifePct: 5 } },
      { slot: 'ring', base: 'ring', name: 'Thiên Ma Chỉ Hoàn', mods: { leech: 3, crit: 4 } },
    ],
    stem: 'Thiên Ma',
    theme: ['allStat', 'lifePct', 'dmgPct'],
    bonus: {
      2: { allStat: 8 },
      4: { lifePct: 10, dmgPct: 20 },
      6: { allStat: 15, leech: 3 },
      8: { dr: 8, crit: 8 },
      10: { allSkills: 2, dmgPct: 50 },
    },
  },
};

// 12/12: mỗi bộ đủ 10 món (binh khí, mũ, áo, vai, tay, quần, giày, ngọc bội, 2 nhẫn); cứ 2 món mở 1 thuộc tính ẩn.
// Món nào chưa khai báo tay thì sinh ra từ `stem` (tên) + `theme` (chỉ số chủ đạo của bộ).
// Binh khí của bộ chung (any) theo loại binh khí của người nhặt: `wpn: true`, tên ghép theo WPN_WORD.
export const SET_MAX = 10;
export const WPN_WORD = {
  jian: 'Kiếm',
  dao: 'Đao',
  qiang: 'Thương',
  anqi: 'Tiêu',
  shan: 'Phiến',
  fist: 'Quyền Sáo',
};
const SET_SLOTS = [
  'weapon',
  'head',
  'body',
  'acc',
  'arms',
  'legs',
  'feet',
  'amulet',
  'ring',
  'ring',
];
const SET_WORD = {
  head: 'Quan',
  body: 'Y',
  acc: 'Phi Phong',
  arms: 'Hộ Uyển',
  legs: 'Khố',
  feet: 'Ngoa',
  amulet: 'Bội',
  ring: 'Giới',
};
const SET_BASE = {
  head: 'head1',
  body: 'body1',
  acc: 'acc1',
  arms: 'arms1',
  legs: 'legs1',
  feet: 'feet1',
  amulet: 'amulet',
  ring: 'ring',
};
const SLOT_MAIN = {
  weapon: ['dmgPct', 40],
  head: ['life', 18],
  body: ['defPct', 35],
  acc: ['defPct', 30],
  arms: ['aspd', 8],
  legs: ['life', 16],
  feet: ['move', 12],
  amulet: ['lifePct', 4],
};
const THEME_V = {
  str: 4,
  dex: 4,
  vit: 4,
  ene: 4,
  luk: 4,
  allStat: 2,
  crit: 3,
  critDmg: 12,
  aspd: 8,
  dodge: 2,
  block: 2,
  poisonPct: 10,
  burnPct: 10,
  summonPct: 10,
  manaRegen: 1,
  regen: 1,
  lifePct: 3,
  find: 15,
  goldPct: 15,
  dr: 2,
  pierce: 8,
  cdr: 3,
  costCut: 4,
  leech: 2,
  thorns: 4,
  move: 8,
  dmgPct: 15,
};
for (const S of Object.values(SETS)) {
  const have = S.pieces.map((p) => p.slot),
    need = [...SET_SLOTS];
  for (const h of have) need.splice(need.indexOf(h), 1);
  let j = 0;
  const used = new Set(S.pieces.map((p) => p.name));
  for (const slot of need) {
    const t = S.theme[j++ % S.theme.length],
      t2 = S.theme[j % S.theme.length],
      mods = {};
    if (slot === 'ring') {
      mods[t] = THEME_V[t] || 4;
      mods[t2] = (mods[t2] || 0) + (THEME_V[t2] || 4);
    } else {
      const [m, v] = SLOT_MAIN[slot];
      mods[m] = v;
      mods[t] = (mods[t] || 0) + (THEME_V[t] || 4);
    }
    if (slot === 'weapon')
      S.pieces.push({ slot, wpn: true, name: S.stem, mods }); // (chỉ bộ chung thiếu binh khí)
    else
      S.pieces.push({
        slot,
        base: SET_BASE[slot],
        name:
          S.stem +
          ' ' +
          (slot === 'ring'
            ? ['Giới', 'Chỉ Hoàn', 'Ngọc Hoàn'].find((w) => !used.has(S.stem + ' ' + w))
            : SET_WORD[slot]),
        mods,
      });
  }
}
