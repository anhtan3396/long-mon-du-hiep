// Linh thú (12/12): ô trang bị thứ 11. Mỗi loài một chỉ số chính; phẩm cấp chia như đồ (Phàm/Linh/Tiên/Thần = độ hiếm 0..3),
// phẩm càng cao chỉ số chính càng mạnh, thêm dòng phụ và nhặt bạc xa hơn. Linh thú đi theo người, tự chạy đi nhặt bạc + Huyền Thiết.
// Mô hình dùng lại quái (rig/monsters.js) thu nhỏ.

// main: [chỉ số, min, max, hệ số lớn theo cấp]
export const PET_KINDS = {
  fox: {
    name: 'Cửu Vĩ Hồ',
    monster: 'fox',
    role: 'Tài lộc',
    main: [
      ['goldPct', 10, 20, 0.02],
      ['find', 8, 15, 0.02],
    ],
  },
  wolf: { name: 'Lang Yêu', monster: 'wolf', role: 'Tấn công', main: [['dmgPct', 6, 12, 0.05]] },
  bull: {
    name: 'Ngưu Ma',
    monster: 'bull',
    role: 'Phòng thủ',
    main: [
      ['defPct', 8, 15, 0.05],
      ['lifePct', 3, 6, 0.02],
    ],
  },
  shanxiao: {
    name: 'Sơn Tiêu',
    monster: 'shanxiao',
    role: 'Kinh nghiệm',
    main: [['xpPct', 4, 8, 0.02]],
  },
  bat: {
    name: 'Bức Yêu',
    monster: 'bat',
    role: 'Hút máu',
    main: [
      ['leech', 1, 3, 0.01],
      ['aspd', 4, 8, 0.02],
    ],
  },
  bonelet: {
    name: 'Tiểu Khô Lâu',
    monster: 'bonelet',
    role: 'Chí mạng',
    main: [
      ['crit', 2, 4, 0.01],
      ['critDmg', 8, 15, 0.03],
    ],
  },
};
export const PET_TIER = ['Phàm', 'Linh', 'Tiên', 'Thần'];
// hệ số chỉ số chính theo phẩm
export const PET_MUL = [1, 1.4, 1.9, 2.6];
// dòng phụ: phẩm n có n dòng
export const PET_EXTRA = [
  ['str', 3, 8, 0.05],
  ['dex', 3, 8, 0.05],
  ['vit', 3, 8, 0.05],
  ['ene', 3, 8, 0.05],
  ['luk', 3, 8, 0.05],
  ['lifePct', 2, 5, 0.02],
  ['move', 3, 6, 0],
  ['xpPct', 2, 4, 0.01],
  ['goldPct', 5, 10, 0.01],
  ['find', 4, 8, 0.01],
  ['crit', 1, 3, 0.01],
];
// bán kính nhặt thay chủ, tính quanh chủ (m)
export const petRange = (it) => 7 + (it.rarity || 0) * 2;
