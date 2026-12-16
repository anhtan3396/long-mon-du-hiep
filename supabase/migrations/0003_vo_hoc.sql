-- Làm lại võ học (16/12): cấp tối đa 200 (đã có ở 0002), đồ Bộ có rarity 4, lộ tuyến 0/1.
-- Chạy trên Supabase: SQL Editor → dán file này → Run (sau 0002).
-- Chỉ thay vài điểm của lm_check bản 0002: rarity 0..4, route null/0/1, chuyển sinh cấp 90, chuyển kiếp cấp 120.
do $$
declare src text;
begin
  select pg_get_functiondef('public.lm_check(jsonb,jsonb,numeric)'::regprocedure) into src;
  src := replace(src, 'not between 0 and 3 then', 'not between 0 and 4 then');
  src := replace(src,
    'if kp < 0 or kp > 10 then return ''kiếp ngoài khoảng''; end if;',
    'if kp < 0 or kp > 10 then return ''kiếp ngoài khoảng''; end if;
  if next->''route'' is not null and jsonb_typeof(next->''route'') <> ''null''
     and (next->>''route'') not in (''0'', ''1'') then return ''lộ tuyến không hợp lệ''; end if;');
  -- chuyển sinh cố định cấp 90, chuyển kiếp cấp 120
  src := replace(src, 'if plv < 40 + 5 * prb then', 'if plv < 90 then');
  src := replace(src, 'if prb < 10 or plv < 90 then', 'if prb < 10 or plv < 120 then');
  execute src;
end $$;
