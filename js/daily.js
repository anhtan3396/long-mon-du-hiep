// Nhiệm vụ ngày (giai đoạn 3, kiểu MU): mỗi ngày 4 việc, qua nửa đêm (giờ máy) thì làm mới.
// Treo máy cũng tính. Xong việc nào bấm nhận việc đó; xong cả 4 nhận thêm phần thưởng lớn.
import { xpFor } from './data/classes.js';

// loại việc: id, tên, cách tính mục tiêu theo cấp, sự kiện nào cộng tiến độ
const KINDS = [
  { id: 'kill', name: (n) => `Hạ ${n} kẻ địch`, goal: (l) => 60 + l * 4, ev: 'kill' },
  { id: 'elite', name: (n) => `Hạ ${n} tinh anh`, goal: (l) => 4 + Math.floor(l / 6), ev: 'elite' },
  { id: 'boss', name: () => 'Hạ 1 thủ lĩnh', goal: () => 1, ev: 'boss' },
  { id: 'gold', name: (n) => `Nhặt ${n} lượng bạc`, goal: (l) => 300 + l * 60, ev: 'gold' },
  { id: 'forge', name: (n) => `Cường hóa ${n} lần`, goal: () => 3, ev: 'forge' },
];
// thưởng mỗi việc: % kinh nghiệm của cấp hiện tại + bạc + Huyền Thiết
const REWARD = (lvl) => ({
  xp: Math.round(xpFor(lvl) * 0.15),
  gold: 80 + lvl * 20,
  mat: 2 + Math.floor(lvl / 10),
});
const BONUS = (lvl) => ({
  xp: Math.round(xpFor(lvl) * 0.4),
  gold: 300 + lvl * 60,
  mat: 8 + Math.floor(lvl / 5),
});

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// chọn 4 việc theo ngày (ai cũng cùng bộ việc trong ngày): luôn có "Hạ kẻ địch", thêm 3 việc khác
function pickKinds(day) {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rest = KINDS.slice(1);
  for (let i = rest.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [KINDS[0], ...rest.slice(0, 3)];
}

export class Daily {
  constructor(g) {
    this.g = g;
    this.day = null;
    this.list = [];
    this.bonus = false;
  }
  load(s) {
    const d = s.daily;
    if (d && d.day === today()) {
      this.day = d.day;
      this.list = d.list;
      this.bonus = !!d.bonus;
      // bản lưu cũ có việc "Mở rương báu" (đã bỏ rương): đổi sang một việc khác chưa có trong ngày
      const lvl = this.g.player?.level || s.level || 1;
      this.list = this.list.map((q) => {
        if (this.kind(q)) return q;
        const k = KINDS.find((k) => !this.list.some((x) => x.id === k.id));
        return { id: k.id, n: 0, goal: k.goal(lvl), done: false };
      });
    } else this.reset();
  }
  toSave() {
    return { day: this.day, list: this.list, bonus: this.bonus };
  }
  reset() {
    const lvl = this.g.player?.level || 1;
    this.day = today();
    this.list = pickKinds(this.day).map((k) => ({
      id: k.id,
      n: 0,
      goal: k.goal(lvl),
      done: false,
    }));
    this.bonus = false;
  }
  kind(q) {
    return KINDS.find((k) => k.id === q.id);
  }
  label(q) {
    return this.kind(q).name(q.goal);
  }
  reward() {
    return REWARD(this.g.player.level);
  }
  bonusReward() {
    return BONUS(this.g.player.level);
  }
  // gọi từ trò chơi: ev = 'kill' | 'elite' | 'boss' | 'chest' | 'gold' | 'forge'
  on(ev, n = 1) {
    if (this.day !== today()) this.reset();
    for (const q of this.list) {
      if (q.done || this.kind(q).ev !== ev || q.n >= q.goal) continue;
      q.n = Math.min(q.goal, q.n + n);
      if (q.n >= q.goal) {
        this.g.say(`Nhiệm vụ ngày xong: ${this.label(q)}. Mở 📅 để nhận thưởng`);
        this.g.ui?.dailyDot?.(true);
      }
    }
  }
  ready() {
    return this.list.some((q) => !q.done && q.n >= q.goal) || this.canBonus();
  }
  canBonus() {
    return !this.bonus && this.list.every((q) => q.done);
  }
  give(R) {
    const P = this.g.player;
    P.gold += R.gold;
    P.mat = (P.mat || 0) + R.mat;
    const O = this.g.offline;
    if (O) O.mute = true;
    P.gainXp(R.xp);
    if (O) O.mute = false;
  }
  claim(i) {
    const q = this.list[i];
    if (!q || q.done || q.n < q.goal) return;
    q.done = true;
    const R = this.reward();
    this.give(R);
    this.g.say(`Nhận thưởng: +${R.xp} kinh nghiệm, +${R.gold} lượng, +${R.mat} Huyền Thiết`);
    this.g.save();
  }
  claimBonus() {
    if (!this.canBonus()) return;
    this.bonus = true;
    const R = this.bonusReward();
    this.give(R);
    this.g.say(
      `Hoàn thành mọi nhiệm vụ hôm nay! +${R.xp} kinh nghiệm, +${R.gold} lượng, +${R.mat} Huyền Thiết`,
    );
    this.g.save();
  }
}
