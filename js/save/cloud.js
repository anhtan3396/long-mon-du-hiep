// Lưu game lên mạng (giai đoạn 4) qua Supabase, gọi thẳng REST bằng fetch, không cần thư viện.
//
// - Đăng nhập kiểu khách (anonymous sign-in): không cần email; phiên lưu ở localStorage.
// - Bản trên máy (LocalSave) luôn là bản chính để chơi offline; bản trên mạng được đẩy lên theo lô (mỗi 60 giây,
//   và khi ẩn tab). Mỗi lần ghi kèm số rev: nếu máy khác đã ghi sau mình → server báo conflict, game hỏi người chơi.
// - Chưa cấu hình (thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY lúc build) thì tắt hẳn, game chạy như cũ.
//
// Thử ở máy: ?cloud=http://localhost:54400 (chỉ chấp nhận localhost) + tools/mock-supabase.mjs

const AUTH_KEY = 'lmdh_auth';
const META_KEY = 'lmdh_cloud'; // { rev } của bản mạng mà bản trên máy dựa vào
const PUSH_EVERY = 60_000;

function config() {
  let url = import.meta.env?.VITE_SUPABASE_URL || '',
    key = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';
  try {
    const q = new URLSearchParams(location.search).get('cloud');
    if (q && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)) {
      url = q;
      key = key || 'local-test-key';
    }
  } catch (e) {}
  return url && key ? { url: url.replace(/\/$/, ''), key } : null;
}

export class Cloud {
  constructor() {
    this.cfg = config();
    this.enabled = !!this.cfg;
    this.session = null;
    this.rev = 0;
    this.status = this.enabled ? 'idle' : 'off'; // off | idle | ok | saving | error | conflict | moved
    this.lastOk = 0;
    this.error = '';
    this.conflict = null; // { rev, data } bản trên mạng mới hơn
    this.pending = null;
    this.lastPush = 0;
    this.onChange = () => {};
    try {
      this.rev = JSON.parse(localStorage.getItem(META_KEY) || '{}').rev || 0;
    } catch (e) {}
  }
  setStatus(s, err = '') {
    this.status = s;
    this.error = err;
    if (s === 'ok') this.lastOk = Date.now();
    this.onChange(this);
  }
  // META = { rev, at }: rev bản mạng mà bản trên máy dựa vào, at = thời điểm (s.at) của bản đã đẩy lên
  keepRev(rev, at = this.lastSyncAt()) {
    this.rev = rev;
    localStorage.setItem(META_KEY, JSON.stringify({ rev, at }));
  }

  // ------------------------------------------------------------ đăng nhập khách
  async auth() {
    if (!this.enabled) throw new Error('chưa cấu hình');
    if (!this.session) {
      try {
        this.session = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
      } catch (e) {}
    }
    const now = Date.now() / 1000;
    if (this.session && this.session.expires_at > now + 60) return this.session;
    if (this.session?.refresh_token) {
      const r = await this.req('/auth/v1/token?grant_type=refresh_token', {
        refresh_token: this.session.refresh_token,
      }).catch(() => null);
      if (r?.access_token) return this.keepSession(r);
    }
    // phiên mới (máy mới hoặc phiên hỏng): tài khoản khách mới, bản trên máy sẽ được đẩy lên như lần đầu
    const r = await this.req('/auth/v1/signup', { data: { game: 'lmdh' } });
    if (!r?.access_token) throw new Error('không đăng nhập được');
    this.keepRev(0, 0);
    return this.keepSession(r);
  }
  keepSession(r) {
    this.session = {
      access_token: r.access_token,
      refresh_token: r.refresh_token,
      expires_at: r.expires_at || Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
      user: r.user?.id,
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(this.session));
    return this.session;
  }
  async req(path, body, token = null, timeout = 8000) {
    const ctl = new AbortController(),
      t = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(this.cfg.url + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: this.cfg.key,
          Authorization: 'Bearer ' + (token || this.cfg.key),
        },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
      const txt = await res.text(),
        json = txt ? JSON.parse(txt) : null;
      if (!res.ok) throw new Error(json?.message || json?.msg || `HTTP ${res.status}`);
      return json;
    } finally {
      clearTimeout(t);
    }
  }
  async rpc(fn, args = {}, anon = false) {
    const s = anon ? null : await this.auth();
    return this.req('/rest/v1/rpc/' + fn, args, s?.access_token);
  }

  // ------------------------------------------------------------ đồng bộ
  // lúc mở game: so bản trên máy với bản trên mạng
  //   → { use: 'local' } | { use: 'remote', data } | { use: 'ask', remote } (cả hai đều đổi kể từ lần đồng bộ cuối)
  async reconcile(local) {
    if (!this.enabled) return { use: 'local' };
    try {
      await this.auth();
      const R = await this.rpc('lm_load');
      this.setStatus('ok');
      if (!R) return { use: 'local' };
      if (!local) {
        this.keepRev(R.rev, R.data.at || 0);
        return { use: 'remote', data: R.data };
      }
      if (R.rev === this.rev) return { use: 'local' }; // bản mạng chưa bị máy khác đổi
      // bản mạng đổi từ máy khác; bản máy không chơi thêm gì kể từ lần đẩy lên cuối → lấy mạng
      if ((local.at || 0) <= this.lastSyncAt()) {
        this.keepRev(R.rev, R.data.at || 0);
        return { use: 'remote', data: R.data };
      }
      return { use: 'ask', remote: R };
    } catch (e) {
      this.setStatus('error', e.message);
      return { use: 'local' };
    }
  }
  lastSyncAt() {
    try {
      return JSON.parse(localStorage.getItem(META_KEY) || '{}').at || 0;
    } catch (e) {
      return 0;
    }
  }
  // gọi mỗi lần game lưu (20 giây/lần): giữ bản mới nhất, đẩy lên theo lô
  queue(data) {
    if (!this.enabled || this.status === 'conflict' || this.status === 'moved') return;
    this.pending = data;
    if (Date.now() - this.lastPush >= PUSH_EVERY) this.push();
  }
  async push(force = false) {
    if (!this.enabled || !this.pending || this.status === 'moved') return;
    if (this.status === 'conflict' && !force) return;
    if (this.inflight) return this.inflight;
    this.inflight = this.pushNow(force).finally(() => (this.inflight = null));
    return this.inflight;
  }
  async pushNow(force) {
    const data = this.pending;
    this.lastPush = Date.now();
    this.setStatus('saving');
    try {
      const r = await this.rpc('lm_save', { p_data: data, p_rev: this.rev, p_force: force });
      if (r.moved) {
        this.pending = null;
        this.setStatus('moved');
      } else if (r.conflict) {
        this.conflict = { rev: r.rev, data: r.data };
        this.setStatus('conflict');
      } else if (r.throttled) {
        // máy chủ chưa nhận (ghi quá dày): giữ bản này, gửi lại sau
        this.lastPush = Date.now() - PUSH_EVERY + 11_000;
        this.setStatus('ok');
        return 'throttled';
      } else {
        if (this.pending === data) this.pending = null;
        this.conflict = null;
        this.keepRev(r.rev, data.at || Date.now());
        this.setStatus('ok');
      }
    } catch (e) {
      this.setStatus('error', e.message);
    }
  }
  // đẩy bằng được bản mới nhất (trước khi tạo mã chuyển máy): đợi qua giới hạn 10 giây nếu cần
  async flush() {
    for (let i = 0; i < 3 && this.pending; i++) {
      if (this.inflight) await this.inflight;
      if (!this.pending) break;
      const r = await this.push();
      if (r !== 'throttled') break;
      await new Promise((ok) => setTimeout(ok, 10_500));
    }
    return !this.pending && this.status === 'ok';
  }
  // mã chuyển máy
  makeCode() {
    return this.rpc('lm_make_code');
  }
  async claimCode(code) {
    const r = await this.rpc('lm_claim_code', { p_code: code });
    if (r.ok) {
      this.keepRev(r.rev, r.data.at || 0);
      this.conflict = null;
      this.setStatus('ok');
    }
    return r;
  }
  // người chơi chọn ở màn xung đột: giữ bản máy này (ghi đè bản mạng) — bản mạng có rev nào thì nhận rev đó
  keepLocal(remoteRev) {
    this.keepRev(remoteRev);
    this.conflict = null;
    if (this.status === 'conflict') this.setStatus('idle');
  }
  top(kind = 'level') {
    return this.rpc(
      'lm_top',
      { p_kind: kind, p_limit: 50 },
      !this.session && !localStorage.getItem(AUTH_KEY),
    );
  }
}
