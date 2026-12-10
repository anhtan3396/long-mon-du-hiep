-- Long Môn Du Hiệp: lưu game lên mạng + bảng xếp hạng + mã chuyển máy (giai đoạn 4).
--
-- Nguyên tắc:
-- * Người chơi đăng nhập kiểu khách (Supabase anonymous sign-in), không cần email.
-- * Client KHÔNG ghi thẳng vào bảng; mọi thao tác đi qua hàm RPC (security definer).
-- * Server tự rút số liệu xếp hạng từ dữ liệu save, không tin số client gửi riêng.
-- * Kiểm tra gian lận: KHÔNG từ chối save (người chơi không bao giờ mất tiến độ vì báo nhầm),
--   chỉ đánh dấu flagged → bị loại khỏi bảng xếp hạng, ghi lý do để xem lại.

create extension if not exists pgcrypto;

create table public.lm_saves (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  data        jsonb not null,
  rev         int not null default 1,           -- tăng mỗi lần ghi; client gửi rev cũ để phát hiện ghi đè chéo máy
  client_at   bigint not null default 0,        -- s.at (ms) của client
  updated_at  timestamptz not null default now(),
  -- rút từ data (server tự tính)
  name        text not null default '',
  cls         text not null default '',
  level       int not null default 1,
  rebirth     int not null default 0,
  rep         int not null default 0,
  xp          bigint not null default 0,
  -- chống gian lận
  flagged     boolean not null default false,
  flag_reason text
);
create index lm_saves_rank_idx on public.lm_saves (rebirth desc, level desc, xp desc) where not flagged;
create index lm_saves_rep_idx on public.lm_saves (rep desc) where not flagged;

-- nhật ký các lần bị đánh dấu (để xem lại, gỡ cờ bằng tay nếu báo nhầm)
create table public.lm_flags (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,
  reason     text not null,
  prev       jsonb,
  next       jsonb,
  created_at timestamptz not null default now()
);

-- mã chuyển máy: tạo ở máy cũ, nhập ở máy mới trong 15 phút
create table public.lm_codes (
  code       text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index lm_codes_user_idx on public.lm_codes (user_id);

alter table public.lm_saves enable row level security;
alter table public.lm_flags enable row level security;
alter table public.lm_codes enable row level security;
-- client chỉ được đọc save của chính mình; không có policy ghi → mọi ghi phải qua RPC
create policy lm_saves_read_own on public.lm_saves for select using (user_id = auth.uid());
revoke all on public.lm_flags, public.lm_codes from anon, authenticated;
revoke insert, update, delete on public.lm_saves from anon, authenticated;

-- ------------------------------------------------------------------ kiểm tra dữ liệu save
-- giới hạn khớp với code game (js/forge.js MAX_PLUS, js/rebirth.js, js/main.js INV/STASH)
create or replace function public.lm_check(prev jsonb, next jsonb, minutes numeric)
returns text language plpgsql immutable as $$
declare
  lv int := coalesce(round((next->>'level')::numeric)::int, 1);
  rb int := coalesce(round((next->>'rebirth')::numeric)::int, 0);
  plv int; prb int; gold numeric; pgold numeric; it jsonb; mx int := 0;
begin
  if lv < 1 or lv > 200 then return 'level ngoài khoảng'; end if;
  if rb < 0 or rb > 10 then return 'rebirth ngoài khoảng'; end if;
  gold := coalesce((next->>'gold')::numeric, 0);
  if gold < 0 or gold > 2e9 then return 'bạc ngoài khoảng'; end if;
  if coalesce((next->>'mat')::numeric, 0) > 1e7 then return 'Huyền Thiết quá nhiều'; end if;
  if jsonb_array_length(coalesce(next->'inv', '[]')) > 60 then return 'hành trang quá 60 ô'; end if;
  if jsonb_array_length(coalesce(next->'stash', '[]')) > 120 then return 'kho quá 120 ô'; end if;
  for it in
    select v from jsonb_array_elements(coalesce(next->'inv', '[]')) v
    union all select v from jsonb_array_elements(coalesce(next->'stash', '[]')) v
    union all select v from jsonb_each(coalesce(next->'equip', '{}')) e(k, v)
  loop
    if jsonb_typeof(it) = 'object' then
      mx := greatest(mx, coalesce(round((it->>'plus')::numeric)::int, 0));
      if coalesce(round((it->>'rarity')::numeric)::int, 0) not between 0 and 3 then return 'độ hiếm đồ không hợp lệ'; end if;
    end if;
  end loop;
  if mx > 15 then return 'cường hóa quá +15'; end if;
  -- điểm tiềm năng: tổng (đã cộng + còn lại) không được vượt cấp*5 + 30/lần chuyển sinh (+ dư 5)
  if coalesce(round((next->'alloc'->>'str')::numeric)::int,0) + coalesce(round((next->'alloc'->>'dex')::numeric)::int,0)
     + coalesce(round((next->'alloc'->>'vit')::numeric)::int,0) + coalesce(round((next->'alloc'->>'ene')::numeric)::int,0)
     + coalesce(round((next->>'points')::numeric)::int,0) > (lv - 1) * 5 + rb * 30 + 5 then
    return 'điểm tiềm năng vượt mức';
  end if;

  if prev is null then
    -- lần đầu lên mạng (có thể đã chơi offline lâu): chỉ kiểm giới hạn tuyệt đối ở trên
    return null;
  end if;
  plv := coalesce(round((prev->>'level')::numeric)::int, 1);
  prb := coalesce(round((prev->>'rebirth')::numeric)::int, 0);
  pgold := coalesce((prev->>'gold')::numeric, 0);
  minutes := greatest(minutes, 0);
  if rb < prb then return 'số lần chuyển sinh giảm'; end if;
  if rb > prb + 1 then return 'chuyển sinh nhảy nhiều lần'; end if;
  if rb = prb + 1 then
    -- chuyển sinh: lúc trước phải đủ cấp 40+5n; sau đó cấp tăng lại theo thời gian
    if plv < 40 + 5 * prb then return 'chuyển sinh khi chưa đủ cấp'; end if;
    if lv - 1 > 4 + minutes * 0.6 then return 'lên cấp quá nhanh sau chuyển sinh'; end if;
  elsif lv - plv > 4 + minutes * 0.6 then
    -- treo máy thật ~10–20 cấp/giờ lúc đầu; cho tới 36 cấp/giờ + 4 (thưởng vắng mặt tối đa 3 cấp)
    return 'lên cấp quá nhanh';
  end if;
  if gold - pgold > 5000 + minutes * (100 + lv * 40) * 3 then return 'bạc tăng quá nhanh'; end if;
  return null;
end $$;

-- ------------------------------------------------------------------ RPC
-- lấy save của mình
create or replace function public.lm_load()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('data', data, 'rev', rev, 'client_at', client_at, 'updated_at', updated_at)
  from lm_saves where user_id = auth.uid()
$$;

-- ghi save. p_rev = rev client đang giữ (0 nếu chưa có). Trả:
--   {ok:true, rev}                        ghi xong
--   {ok:false, conflict:true, rev, data}  trên mạng có bản mới hơn từ máy khác → client hỏi người chơi
--   {ok:true, throttled:true, rev}        ghi quá dày (<10 giây), bỏ qua → client giữ lại, gửi sau
--   {ok:false, moved:true}                 tài khoản này đã chuyển nhân vật sang máy khác (mã chuyển máy)
create or replace function public.lm_save(p_data jsonb, p_rev int, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cur lm_saves;
  reason text;
  had boolean;
  mins numeric;
  nrev int;
begin
  if uid is null then raise exception 'chưa đăng nhập'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'save không hợp lệ'; end if;
  if pg_column_size(p_data) > 512 * 1024 then raise exception 'save quá lớn'; end if;
  select * into cur from lm_saves where user_id = uid for update;
  had := found;
  if had then
    if not p_force and p_rev <> cur.rev then
      return jsonb_build_object('ok', false, 'conflict', true, 'rev', cur.rev, 'data', cur.data);
    end if;
    if not p_force and now() - cur.updated_at < interval '10 seconds' then
      return jsonb_build_object('ok', true, 'throttled', true, 'rev', cur.rev);
    end if;
    mins := extract(epoch from now() - cur.updated_at) / 60;
    reason := lm_check(cur.data, p_data, mins);
  elsif p_rev > 0 then
    -- client từng đồng bộ (rev>0) mà trên mạng không còn save → đã chuyển sang máy khác bằng mã
    return jsonb_build_object('ok', false, 'moved', true);
  else
    reason := lm_check(null, p_data, 0);
  end if;
  if reason is not null then
    insert into lm_flags (user_id, reason, prev, next)
      values (uid, reason, cur.data, p_data);
  end if;
  nrev := coalesce(cur.rev, 0) + 1;
  insert into lm_saves as s (user_id, data, rev, client_at, updated_at, name, cls, level, rebirth, rep, xp, flagged, flag_reason)
  values (
    uid, p_data, nrev, coalesce(round((p_data->>'at')::numeric)::bigint, 0), now(),
    left(coalesce(p_data->>'name', ''), 16), left(coalesce(p_data->>'cls', ''), 24),
    coalesce(round((p_data->>'level')::numeric)::int, 1), coalesce(round((p_data->>'rebirth')::numeric)::int, 0),
    coalesce(round((p_data->>'rep')::numeric)::int, 0), coalesce(round((p_data->>'xp')::numeric)::bigint, 0),
    reason is not null, reason
  )
  on conflict (user_id) do update set
    data = excluded.data, rev = excluded.rev, client_at = excluded.client_at, updated_at = now(),
    name = excluded.name, cls = excluded.cls, level = excluded.level, rebirth = excluded.rebirth,
    rep = excluded.rep, xp = excluded.xp,
    -- đã bị đánh dấu thì giữ cờ (gỡ bằng tay)
    flagged = s.flagged or excluded.flagged,
    flag_reason = coalesce(excluded.flag_reason, s.flag_reason);
  return jsonb_build_object('ok', true, 'rev', nrev, 'flagged', reason is not null);
end $$;

-- bảng xếp hạng: kind = 'level' (chuyển sinh rồi cấp) | 'rep' (danh vọng). Kèm hạng của mình.
create or replace function public.lm_top(p_kind text default 'level', p_limit int default 50)
returns jsonb language sql stable security definer set search_path = public as $$
  with ranked as (
    select user_id, name, cls, level, rebirth, rep,
      row_number() over (
        order by
          case when p_kind = 'rep' then rep end desc nulls last,
          rebirth desc, level desc, xp desc, updated_at
      ) as rank
    from lm_saves where not flagged and name <> ''
  )
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object(
        'rank', rank, 'name', name, 'cls', cls, 'level', level, 'rebirth', rebirth, 'rep', rep,
        'me', user_id = auth.uid()) order by rank)
      from ranked where rank <= least(greatest(p_limit, 1), 100)), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rank, 'name', name, 'level', level, 'rebirth', rebirth, 'rep', rep)
           from ranked where user_id = auth.uid()),
    'total', (select count(*) from ranked)
  )
$$;

-- tạo mã chuyển máy (8 ký tự, bỏ chữ dễ nhầm), sống 15 phút; mỗi người 1 mã
create or replace function public.lm_make_code()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
  i int;
begin
  if uid is null then raise exception 'chưa đăng nhập'; end if;
  if not exists (select 1 from lm_saves where user_id = uid) then raise exception 'chưa có save trên mạng'; end if;
  delete from lm_codes where user_id = uid or expires_at < now();
  loop
    c := '';
    for i in 1..8 loop
      c := c || substr(abc, 1 + (get_byte(gen_random_bytes(1), 0) % length(abc)), 1);
    end loop;
    exit when not exists (select 1 from lm_codes where code = c);
  end loop;
  insert into lm_codes (code, user_id, expires_at) values (c, uid, now() + interval '15 minutes');
  return jsonb_build_object('code', c, 'expires_in', 900);
end $$;

-- nhập mã ở máy mới: save của máy cũ chuyển sang tài khoản máy này (máy cũ thành tài khoản trống)
create or replace function public.lm_claim_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  src uuid;
  sv lm_saves;
begin
  if uid is null then raise exception 'chưa đăng nhập'; end if;
  delete from lm_codes where expires_at < now();
  select user_id into src from lm_codes where code = upper(trim(p_code));
  if src is null then
    return jsonb_build_object('ok', false, 'error', 'Mã không đúng hoặc đã hết hạn');
  end if;
  delete from lm_codes where code = upper(trim(p_code));
  if src = uid then
    return jsonb_build_object('ok', false, 'error', 'Đây là mã của chính máy này');
  end if;
  select * into sv from lm_saves where user_id = src for update;
  delete from lm_saves where user_id = uid;
  update lm_saves set user_id = uid, rev = rev + 1, updated_at = now() where user_id = src
    returning * into sv;
  return jsonb_build_object('ok', true, 'rev', sv.rev, 'data', sv.data);
end $$;

revoke all on function public.lm_check(jsonb, jsonb, numeric) from public, anon, authenticated;
grant execute on function public.lm_load() to authenticated;
grant execute on function public.lm_save(jsonb, int, boolean) to authenticated;
grant execute on function public.lm_top(text, int) to anon, authenticated;
grant execute on function public.lm_make_code() to authenticated;
grant execute on function public.lm_claim_code(text) to authenticated;
