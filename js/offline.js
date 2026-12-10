// Thưởng khi vắng mặt (giai đoạn 3, kiểu MU): rời game rồi quay lại thì được kinh nghiệm + bạc theo thời gian vắng.
//
// Cách tính:
//   - Trong lúc treo máy, đo tốc độ thật (kinh nghiệm/phút, bạc/phút) rồi lưu vào save (trung bình trượt).
//   - Chưa treo máy lần nào (hoặc đã lên cấp xa so với lúc đo) → dùng tốc độ ước lượng theo cấp.
//   - Thưởng = tốc độ × số phút vắng × SHARE. Vắng tối đa CAP_H tiếng, tối thiểu MIN_MIN phút mới tính.
//   - Trần an toàn: không quá MAX_LEVELS cấp mỗi lần nhận, để không nhảy cấp quá xa.
// Khi lên mạng (giai đoạn 4) server sẽ tính lại con số này từ giờ server, không tin giờ máy.
import { xpFor } from './data/classes.js';

export const OFFLINE = {
  CAP_H: 12, // tối đa 12 tiếng
  SHARE: 0.5, // được 50% so với ngồi treo máy thật
  MIN_MIN: 5, // vắng dưới 5 phút thì không tính
  MAX_LEVELS: 3, // mỗi lần nhận tối đa ~3 cấp
  SAMPLE_S: 60, // cứ 60 giây treo máy thì cập nhật tốc độ một lần
};

// tốc độ ước lượng khi chưa đo được: ~40 phút treo máy lên 1 cấp, bạc tăng theo cấp
export const guessRate = (lvl) => ({
  xp: xpFor(lvl) / 40,
  gold: 4 + lvl * 3,
  lvl,
  guess: true,
});

export class Offline {
  constructor(g) {
    this.g = g;
    this.rate = null; // { xp, gold, lvl } mỗi phút, đo khi treo máy
    this.acc = { t: 0, xp: 0, gold: 0 };
    this.pending = null; // phần thưởng đang chờ người chơi bấm "Nhận"
  }
  load(s) {
    const r = s && s.offline;
    this.rate =
      r && r.xp >= 0 && r.gold >= 0 && r.lvl ? { xp: r.xp, gold: r.gold, lvl: r.lvl } : null;
  }
  toSave() {
    return this.rate;
  }
  // gọi từ gainXp / nhặt bạc
  earn(kind, n) {
    if (this.mute) return; // (thưởng nhiệm vụ/vắng mặt không tính vào tốc độ treo máy)
    if (this.g.auto.on) this.acc[kind] += n;
  }
  // gọi mỗi khung hình
  update(dt) {
    const g = this.g,
      P = g.player;
    if (!g.auto.on || !P || !P.alive) return;
    this.acc.t += dt;
    if (this.acc.t < OFFLINE.SAMPLE_S) return;
    const min = this.acc.t / 60,
      now = { xp: this.acc.xp / min, gold: this.acc.gold / min, lvl: P.level };
    // trung bình trượt; lên cấp nhiều so với lúc đo thì bỏ số cũ
    const old = this.rate && Math.abs(P.level - this.rate.lvl) <= 2 ? this.rate : null;
    this.rate = old
      ? {
          xp: old.xp * 0.7 + now.xp * 0.3,
          gold: old.gold * 0.7 + now.gold * 0.3,
          lvl: P.level,
        }
      : now;
    this.acc = { t: 0, xp: 0, gold: 0 };
  }
  // tốc độ dùng để tính thưởng ở cấp hiện tại
  rateFor(lvl) {
    const r = this.rate;
    if (!r || Math.abs(lvl - r.lvl) > 5) return guessRate(lvl); // (chuyển sinh → cấp tụt, số cũ cũng bỏ)
    // đo được tốc độ quá thấp (vd treo máy trong thành) → lấy mức ước lượng làm sàn
    const g = guessRate(lvl);
    return { xp: Math.max(r.xp, g.xp * 0.5), gold: Math.max(r.gold, g.gold * 0.5), lvl: r.lvl };
  }
  // tính phần thưởng từ thời điểm lưu cuối (savedAt, ms) tới bây giờ
  compute(savedAt, P, now = Date.now()) {
    if (!savedAt || !P) return null;
    const gapMs = now - savedAt;
    if (!(gapMs > 0)) return null; // đồng hồ máy bị chỉnh lùi → bỏ qua
    const gapMin = gapMs / 60000;
    if (gapMin < OFFLINE.MIN_MIN) return null;
    const min = Math.min(gapMin, OFFLINE.CAP_H * 60),
      r = this.rateFor(P.level);
    let xp = Math.floor(r.xp * min * OFFLINE.SHARE);
    // trần: không vượt quá MAX_LEVELS cấp
    let room = xpFor(P.level) - P.xp;
    for (let l = P.level + 1; l < P.level + OFFLINE.MAX_LEVELS; l++) room += xpFor(l);
    xp = Math.min(xp, Math.max(0, room));
    const gold = Math.floor(r.gold * min * OFFLINE.SHARE);
    if (xp <= 0 && gold <= 0) return null;
    return { gapMin, min, capped: gapMin > OFFLINE.CAP_H * 60, xp, gold, guess: !!r.guess };
  }
  claim() {
    const g = this.g,
      P = g.player,
      R = this.pending;
    if (!R || !P) return;
    this.pending = null;
    P.gold += R.gold;
    P.gainXp(R.xp);
    g.say(`Nhận thưởng vắng mặt: +${fmt(R.xp)} kinh nghiệm, +${fmt(R.gold)} lượng`);
    g.save();
  }
}

export const fmt = (n) => Math.round(n).toLocaleString('vi-VN');
export const fmtDur = (min) => {
  const h = Math.floor(min / 60),
    m = Math.floor(min % 60);
  return h ? `${h} giờ${m ? ` ${m} phút` : ''}` : `${m} phút`;
};
