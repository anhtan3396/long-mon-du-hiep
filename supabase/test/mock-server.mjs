// Máy chủ giả Supabase để thử lưu mạng ở máy, KHÔNG dùng thật:
// Postgres nhúng chạy đúng migration thật + một lớp HTTP nhỏ bắt chước Auth (đăng nhập khách) và PostgREST (/rest/v1/rpc).
// Chạy: node supabase/test/mock-server.mjs [port=54400]   → game mở với ?cloud=http://localhost:54400
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import http from 'http';

const PORT = Number(process.argv[2] || 54400);
const here = path.dirname(new URL(import.meta.url).pathname);
const dir = '/tmp/lmdh-pg-mock';
fs.rmSync(dir, { recursive: true, force: true });
const pgdb = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'pg', port: PORT + 1, persistent: false, onLog: () => {} });
await pgdb.initialise();
await pgdb.start();
const db = new pg.Client({ host: 'localhost', port: PORT + 1, user: 'postgres', password: 'pg', database: 'postgres' });
await db.connect();
for (const f of [path.join(here, '00_supabase_stub.sql'), ...fs.readdirSync(path.join(here, '../migrations')).sort().map((f) => path.join(here, '../migrations', f))])
  await db.query(fs.readFileSync(f, 'utf8'));

// token giả: "u:<uuid>" (access) và "r:<uuid>" (refresh)
const RPC_ARGS = { lm_load: [], lm_save: ['p_data', 'p_rev', 'p_force'], lm_top: ['p_kind', 'p_limit'], lm_make_code: [], lm_claim_code: ['p_code'] };
const CAST = { p_data: 'jsonb', p_rev: 'int', p_force: 'boolean', p_kind: 'text', p_limit: 'int', p_code: 'text' };
let lock = Promise.resolve();
async function run(user, fn, args) {
  const names = RPC_ARGS[fn].filter((k) => k in args);
  const sql = `select ${fn}(${names.map((k, i) => `${k} => $${i + 1}::${CAST[k]}`).join(', ')}) as r`;
  const vals = names.map((k) => (CAST[k] === 'jsonb' ? JSON.stringify(args[k]) : args[k]));
  const job = lock.then(async () => {
    await db.query('begin');
    try {
      const role = user ? 'authenticated' : 'anon';
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user, role } : { role })]);
      await db.query(`set local role ${role}`);
      const r = await db.query(sql, vals);
      await db.query('commit');
      return r.rows[0].r;
    } catch (e) {
      await db.query('rollback');
      throw e;
    }
  });
  lock = job.catch(() => {});
  return job;
}
const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
// để test: /__admin/age?min=N → lùi updated_at mọi save N phút (giả thời gian trôi); /__admin/saves → xem
http
  .createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204);
    let body = '';
    for await (const c of req) body += c;
    const u = new URL(req.url, 'http://x');
    try {
      if (u.pathname === '/__admin/age') {
        await db.query(`update lm_saves set updated_at = updated_at - ($1 || ' minutes')::interval`, [u.searchParams.get('min') || '1']);
        return send(res, 200, { ok: true });
      }
      if (u.pathname === '/__admin/saves')
        return send(res, 200, (await db.query(`select user_id, name, level, rev, flagged, flag_reason from lm_saves`)).rows);
      if (u.pathname === '/auth/v1/signup') {
        const id = (await db.query(`insert into auth.users (is_anonymous) values (true) returning id`)).rows[0].id;
        return send(res, 200, { access_token: 'u:' + id, refresh_token: 'r:' + id, expires_in: 3600, user: { id } });
      }
      if (u.pathname === '/auth/v1/token') {
        const t = JSON.parse(body || '{}').refresh_token || '';
        if (!t.startsWith('r:')) return send(res, 400, { msg: 'bad refresh' });
        const id = t.slice(2);
        return send(res, 200, { access_token: 'u:' + id, refresh_token: t, expires_in: 3600, user: { id } });
      }
      const m = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
      if (m && RPC_ARGS[m[1]]) {
        const tok = (req.headers.authorization || '').replace(/^Bearer /, '');
        const user = tok.startsWith('u:') ? tok.slice(2) : null;
        return send(res, 200, await run(user, m[1], JSON.parse(body || '{}')));
      }
      send(res, 404, { message: 'not found' });
    } catch (e) {
      send(res, 400, { message: e.message });
    }
  })
  .listen(PORT, () => console.log(`mock supabase http://localhost:${PORT}`));
const stop = async () => {
  await db.end().catch(() => {});
  await pgdb.stop().catch(() => {});
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
