// Test SQL lưu mạng trên Postgres nhúng (không cần Docker). Chạy: node supabase/test/cloud.test.mjs
// (node_modules dùng chung với projects/vibecodegame/supabase/test: embedded-postgres + pg)
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const dir = '/tmp/lmdh-pg-test';
fs.rmSync(dir, { recursive: true, force: true });
const pgdb = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'pg', port: 54331, persistent: false, onLog: () => {} });
await pgdb.initialise();
await pgdb.start();
const db = new pg.Client({ host: 'localhost', port: 54331, user: 'postgres', password: 'pg', database: 'postgres' });
await db.connect();
for (const f of [path.join(here, '00_supabase_stub.sql'), ...fs.readdirSync(path.join(here, '../migrations')).sort().map((f) => path.join(here, '../migrations', f))])
  await db.query(fs.readFileSync(f, 'utf8'));

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(cond ? '  ✅' : '  ❌', name, cond ? '' : JSON.stringify(extra)); };
async function as(user, sql, params = []) {
  await db.query('begin');
  try {
    const role = user ? 'authenticated' : 'anon';
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user, role, is_anonymous: true } : { role })]);
    await db.query(`set local role ${role}`);
    const r = await db.query(sql, params);
    await db.query('commit');
    return r.rows[0] ? Object.values(r.rows[0])[0] : null;
  } catch (e) { await db.query('rollback'); throw e; }
}
const err = async (fn) => { try { await fn(); return null; } catch (e) { return e.message; } };
const mk = async () => (await db.query(`insert into auth.users (is_anonymous) values (true) returning id`)).rows[0].id;
// cho "thời gian trôi" bằng cách lùi updated_at
const age = (u, min) => db.query(`update lm_saves set updated_at = now() - ($2 || ' minutes')::interval where user_id = $1`, [u, String(min)]);
const save = (o) => ({ cls: 'hangiang', name: 'A', level: 1, xp: 0, gold: 30, mat: 0, rebirth: 0, rep: 0, alloc: { str: 0, dex: 0, vit: 0, ene: 0 }, points: 0, inv: [], stash: [], equip: {}, at: Date.now(), ...o });

const a = await mk(), b = await mk(), c = await mk();

console.log('Ghi / đọc');
let r = await as(a, `select lm_save($1, 0)`, [save({ name: 'Tân', level: 5, points: 20 })]);
ok('lần đầu ghi ok, rev 1', r.ok && r.rev === 1 && !r.flagged, r);
r = await as(a, `select lm_load()`);
ok('đọc lại đúng', r.rev === 1 && r.data.name === 'Tân', r);
ok('người khác không đọc được', (await as(b, `select lm_load()`)) === null);
ok('anon không gọi lm_save', !!(await err(() => as(null, `select lm_save($1, 0)`, [save({})]))));
ok('không ghi thẳng bảng', !!(await err(() => as(a, `update lm_saves set level = 99`))));
ok('không đọc bảng cờ', !!(await err(() => as(a, `select count(*) from lm_flags`))));
r = await as(a, `select count(*)::int from lm_saves`);
ok('select bảng chỉ thấy của mình', r === 1, r);

console.log('Chống ghi đè chéo máy + chống ghi dày');
r = await as(a, `select lm_save($1, 1)`, [save({ name: 'Tân', level: 5, points: 20 })]);
ok('ghi lại trong 10 giây → throttled', r.ok && r.throttled && r.rev === 1, r);
await age(a, 1);
r = await as(a, `select lm_save($1, 0)`, [save({ name: 'Tân', level: 6, points: 25 })]);
ok('rev cũ → conflict, trả bản trên mạng', !r.ok && r.conflict && r.rev === 1 && r.data.level === 5, r);
r = await as(a, `select lm_save($1, 0, true)`, [save({ name: 'Tân', level: 6, points: 25 })]);
ok('force → ghi đè', r.ok && r.rev === 2, r);

console.log('Kiểm tra gian lận (đánh dấu, không chặn)');
await age(b, 0);
r = await as(b, `select lm_save($1, 0)`, [save({ name: 'Bình', level: 30, points: 145 })]);
ok('lần đầu cấp 30 (chơi offline trước) ok', r.ok && !r.flagged, r);
await age(b, 10);
r = await as(b, `select lm_save($1, 1)`, [save({ name: 'Bình', level: 38, points: 185 })]);
ok('10 phút +8 cấp: hợp lệ', r.ok && !r.flagged, r);
await age(b, 1);
r = await as(b, `select lm_save($1, 2)`, [save({ name: 'Bình', level: 60, points: 295 })]);
ok('1 phút +22 cấp: bị đánh dấu nhưng vẫn lưu', r.ok && r.flagged && r.rev === 3, r);
r = await as(b, `select lm_load()`);
ok('save vẫn giữ (không mất tiến độ)', r.data.level === 60);
r = (await db.query(`select reason from lm_flags where user_id = $1`, [b])).rows[0];
ok('ghi lý do', r && r.reason === 'lên cấp quá nhanh', r);

await age(c, 0);
for (const [name, bad, why] of [
  ['đồ +16', { equip: { weapon: { plus: 16, rarity: 1 } } }, 'cường hóa quá +15'],
  ['điểm tiềm năng thừa', { level: 10, alloc: { str: 100, dex: 0, vit: 0, ene: 0 } }, 'điểm tiềm năng vượt mức'],
  ['bạc âm', { gold: -5 }, 'bạc ngoài khoảng'],
  ['rebirth 11', { rebirth: 11 }, 'rebirth ngoài khoảng'],
  ['túi 61 ô', { inv: Array(61).fill(null) }, 'hành trang quá 60 ô'],
]) {
  const u = await mk();
  r = await as(u, `select lm_save($1, 0)`, [save(bad)]);
  const fr = (await db.query(`select flag_reason from lm_saves where user_id = $1`, [u])).rows[0].flag_reason;
  ok(`${name} → cờ "${why}"`, r.flagged && fr === why, { r, fr });
}

console.log('Chuyển sinh hợp lệ / không hợp lệ');
const d = await mk();
await as(d, `select lm_save($1, 0)`, [save({ name: 'Đông', level: 41, gold: 9000, points: 200 })]);
await age(d, 2);
r = await as(d, `select lm_save($1, 1)`, [save({ name: 'Đông', level: 1, rebirth: 1, gold: 4000, points: 30 })]);
ok('cấp 41 → chuyển sinh 1 ok', r.ok && !r.flagged, r);
const e = await mk();
await as(e, `select lm_save($1, 0)`, [save({ name: 'Én', level: 20, points: 95 })]);
await age(e, 2);
r = await as(e, `select lm_save($1, 1)`, [save({ name: 'Én', level: 1, rebirth: 1, points: 30 })]);
ok('cấp 20 mà chuyển sinh → cờ', r.flagged, r);

console.log('Chuyển kiếp');
const k1 = await mk();
await as(k1, `select lm_save($1, 0)`, [save({ name: 'Kiếp', level: 92, rebirth: 10, gold: 300000, points: 455 + 300 })]);
await age(k1, 2);
r = await as(k1, `select lm_save($1, 1)`, [save({ name: 'Kiếp', level: 1, rebirth: 0, kiep: 1, gold: 100000, points: 360 })]);
ok('10 chuyển + cấp 92 → chuyển kiếp 1 ok', r.ok && !r.flagged, r);
const k2 = await mk();
await as(k2, `select lm_save($1, 0)`, [save({ name: 'Gian', level: 92, rebirth: 5, gold: 300000, points: 455 + 150 })]);
await age(k2, 2);
r = await as(k2, `select lm_save($1, 1)`, [save({ name: 'Gian', level: 1, rebirth: 0, kiep: 1, points: 360 })]);
ok('5 chuyển mà chuyển kiếp → cờ', r.flagged, r);
const k3 = await mk();
await as(k3, `select lm_save($1, 0)`, [save({ name: 'Giảm', level: 50, rebirth: 3, points: 245 + 90 })]);
await age(k3, 2);
r = await as(k3, `select lm_save($1, 1)`, [save({ name: 'Giảm', level: 50, rebirth: 0, points: 245 })]);
ok('chuyển sinh giảm mà không chuyển kiếp → cờ', r.flagged, r);

console.log('Bảng xếp hạng');
r = await as(a, `select lm_top('level', 50)`);
ok('không có người bị cờ', !r.top.some((x) => ['Bình', 'Én'].includes(x.name)), r.top.map((x) => x.name));
ok('chuyển kiếp xếp đầu', r.top[0].name === 'Kiếp' && r.top[0].kiep === 1, r.top.map((x) => x.name));
ok('chuyển sinh xếp trên cấp cao', r.top[1].name === 'Đông', r.top.map((x) => x.name));
ok('người gian lận kiếp bị loại', !r.top.some((x) => ['Gian', 'Giảm'].includes(x.name)), r.top.map((x) => x.name));
ok('đánh dấu "me" + hạng của mình', r.me && r.me.name === 'Tân' && r.top.find((x) => x.me)?.name === 'Tân', r.me);
ok('không lộ user_id', !JSON.stringify(r).match(/[0-9a-f]{8}-[0-9a-f]{4}-/), '');
r = await as(null, `select lm_top('rep', 10)`);
ok('khách chưa đăng nhập xem được', Array.isArray(r.top) && r.me === null, r);

console.log('Mã chuyển máy');
const phone = await mk();
ok('chưa có save thì không tạo mã', !!(await err(() => as(phone, `select lm_make_code()`))));
r = await as(a, `select lm_make_code()`);
const code = r.code;
ok('mã 8 ký tự', /^[A-Z2-9]{8}$/.test(code), r);
r = await as(phone, `select lm_claim_code($1)`, ['XXXXXXXX']);
ok('mã sai → báo lỗi', !r.ok && r.error, r);
r = await as(a, `select lm_claim_code($1)`, [code]);
ok('máy cũ nhập mã của chính mình → báo', !r.ok, r);
r = await as(a, `select lm_make_code()`);
r = await as(phone, `select lm_claim_code($1)`, [r.code.toLowerCase() + ' ']);
ok('máy mới nhập mã (chữ thường, thừa cách) → nhận save', r.ok && r.data.name === 'Tân', r);
ok('máy cũ giờ trống', (await as(a, `select lm_load()`)) === null);
r = await as(a, `select lm_save($1, 3)`, [save({ name: 'Tân' })]);
ok('máy cũ đẩy tiếp (rev>0) → moved, không tạo bản trùng', !r.ok && r.moved, r);
ok('vẫn không có save ở máy cũ', (await as(a, `select lm_load()`)) === null);
r = await as(phone, `select lm_load()`);
ok('máy mới đọc được save', r && r.data.name === 'Tân');
await db.query(`update lm_codes set expires_at = now() - interval '1 minute'`);
const code2 = (await as(phone, `select lm_make_code()`)).code;
await db.query(`update lm_codes set expires_at = now() - interval '1 minute'`);
r = await as(a, `select lm_claim_code($1)`, [code2]);
ok('mã hết hạn → không nhận', !r.ok, r);

console.log(`\n${pass} pass, ${fail} fail`);
await db.end();
await pgdb.stop();
process.exit(fail ? 1 : 0);
