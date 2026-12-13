-- Chuyển kiếp (13/12): sau 10 lần chuyển sinh + cấp 90 thì chuyển kiếp, chuyển sinh về 0.
-- 1 kiếp = 12 lần chuyển sinh (điểm tiềm năng +360). Sửa kiểm tra gian lận + xếp hạng theo kiếp.
-- Chạy trên Supabase: SQL Editor → dán file này → Run (sau 0001).

create or replace function public.lm_check(prev jsonb, next jsonb, minutes numeric)
returns text language plpgsql immutable as $$
declare
  lv int := coalesce(round((next->>'level')::numeric)::int, 1);
  rb int := coalesce(round((next->>'rebirth')::numeric)::int, 0);
  kp int := coalesce(round((next->>'kiep')::numeric)::int, 0);
  pkp int;
  plv int; prb int; gold numeric; pgold numeric; it jsonb; mx int := 0;
begin
  if lv < 1 or lv > 200 then return 'level ngoài khoảng'; end if;
  if rb < 0 or rb > 10 then return 'rebirth ngoài khoảng'; end if;
  if kp < 0 or kp > 10 then return 'kiếp ngoài khoảng'; end if;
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
     + coalesce(round((next->>'points')::numeric)::int,0) > (lv - 1) * 5 + (kp * 12 + rb) * 30 + 5 then
    return 'điểm tiềm năng vượt mức';
  end if;

  if prev is null then
    -- lần đầu lên mạng (có thể đã chơi offline lâu): chỉ kiểm giới hạn tuyệt đối ở trên
    return null;
  end if;
  plv := coalesce(round((prev->>'level')::numeric)::int, 1);
  prb := coalesce(round((prev->>'rebirth')::numeric)::int, 0);
  pkp := coalesce(round((prev->>'kiep')::numeric)::int, 0);
  pgold := coalesce((prev->>'gold')::numeric, 0);
  minutes := greatest(minutes, 0);
  if kp < pkp then return 'số lần chuyển kiếp giảm'; end if;
  if kp > pkp + 1 then return 'chuyển kiếp nhảy nhiều lần'; end if;
  if kp = pkp + 1 then
    -- chuyển kiếp: lúc trước phải đủ 10 lần chuyển sinh + cấp 90; chuyển sinh về 0
    if prb < 10 or plv < 90 then return 'chuyển kiếp khi chưa đủ điều kiện'; end if;
    if rb <> 0 then return 'chuyển kiếp mà chuyển sinh không về 0'; end if;
    if lv - 1 > 4 + minutes * 0.6 then return 'lên cấp quá nhanh sau chuyển kiếp'; end if;
    if gold - pgold > 5000 + minutes * (100 + lv * 40) * 3 then return 'bạc tăng quá nhanh'; end if;
    return null;
  end if;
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

create or replace function public.lm_top(p_kind text default 'level', p_limit int default 50)
returns jsonb language sql stable security definer set search_path = public as $$
  with ranked as (
    select user_id, name, cls, level, rebirth, coalesce(round((data->>'kiep')::numeric)::int, 0) as kiep, rep,
      row_number() over (
        order by
          case when p_kind = 'rep' then rep end desc nulls last,
          coalesce(round((data->>'kiep')::numeric)::int, 0) desc, rebirth desc, level desc, xp desc, updated_at
      ) as rank
    from lm_saves where not flagged and name <> ''
  )
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object(
        'rank', rank, 'name', name, 'cls', cls, 'level', level, 'rebirth', rebirth, 'kiep', kiep, 'rep', rep,
        'me', user_id = auth.uid()) order by rank)
      from ranked where rank <= least(greatest(p_limit, 1), 100)), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rank, 'name', name, 'level', level, 'rebirth', rebirth, 'kiep', kiep, 'rep', rep)
           from ranked where user_id = auth.uid()),
    'total', (select count(*) from ranked)
  )
$$;
