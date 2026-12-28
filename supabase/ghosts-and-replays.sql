-- Cozy Links: ghosts of the best rounds, the leaderboard's note for automatic putting, and the shared replay bank.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it again is harmless, and it is
-- fine whether or not you ran ghosts-and-auto-putt.sql before (this one includes it).
-- It changes the leaderboard (everything named hl_board) and adds the replay bank (everything named hl_replay);
-- nothing else in the project is touched, and it needs no sign-ins of any kind.
--
-- Ghosts and automatic putting: each posted round keeps where each shot came to rest on each hole (a short list of
-- points on the hole, nothing else), and can say that the game putted for the player. Only rounds posted from now on
-- have them.
--
-- The replay bank: anyone playing can save a shot's replay under a title and a nickname, and everyone can watch the
-- saved ones. A replay is only the ball's path, its bounces and the hole's weather; no camera picture or video is
-- ever sent. The same protections as the leaderboard: the table is locked and only these functions reach it, names
-- and titles are checked, and each browser and network has limits. The browser that saved a replay can delete it.
-- To remove any replay yourself: Table Editor > hl_replays, select the row, Delete.

alter table public.hl_board add column if not exists auto_putt boolean not null default false;
alter table public.hl_board add column if not exists shots jsonb;

-- posting a round: the same checks as before, and the note
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false, p_shots jsonb default null
) returns integer
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  n int := coalesce(array_length(p_card, 1), 0);
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  flat text;
  v_strokes int := 0; v_par int := 0; i int;
  hdrs json; ip text; iph text;
  new_id bigint; place int;
  h jsonb; pt jsonb;
begin
  -- the round itself
  if p_course is null or p_course !~ '^[a-z0-9][a-z0-9:_-]{0,39}$' then raise exception 'Unknown course'; end if;
  if p_course_name is null or char_length(btrim(p_course_name)) not between 1 and 60 then raise exception 'Unknown course'; end if;
  if p_input is null or p_input not in ('keys', 'stick', 'club') then raise exception 'Unknown way of playing'; end if;
  if n < 1 or n > 18 or coalesce(array_length(p_pars, 1), 0) <> n then raise exception 'The card is incomplete'; end if;
  for i in 1 .. n loop
    if p_pars[i] is null or p_pars[i] not between 3 and 6 then raise exception 'The card has a wrong par'; end if;
    -- no score below one, no hole in one on a par 5 or 6 (an albatross 2 on a par 5 is fine), nothing past the pick-up limit
    if p_card[i] is null or p_card[i] < greatest(1, p_pars[i] - 3) or p_card[i] > greatest(10, p_pars[i] + 5) then
      raise exception 'Hole % has a score that can''t happen', i;
    end if;
    v_strokes := v_strokes + p_card[i]; v_par := v_par + p_pars[i];
  end loop;
  if p_seconds is null or p_seconds < n * 25 or p_seconds > 86400 then raise exception 'That round was too quick to be real'; end if;

  -- the ghosts: for each hole a list of up to 12 points [x, d] in metres on the hole, no more points than strokes
  if p_shots is not null then
    if jsonb_typeof(p_shots) <> 'array' or jsonb_array_length(p_shots) <> n or pg_column_size(p_shots) > 12000 then raise exception 'The shots don''t match the card'; end if;
    for i in 1 .. n loop
      h := p_shots -> (i - 1);
      if jsonb_typeof(h) <> 'array' or jsonb_array_length(h) > least(12, p_card[i]) then raise exception 'The shots don''t match the card'; end if;
      for pt in select value from jsonb_array_elements(h) loop
        if jsonb_typeof(pt) <> 'array' or jsonb_array_length(pt) <> 2
           or jsonb_typeof(pt -> 0) <> 'number' or jsonb_typeof(pt -> 1) <> 'number'
           or abs((pt ->> 0)::numeric) > 1500 or abs((pt ->> 1)::numeric) > 1500 then
          raise exception 'The shots don''t match the card';
        end if;
      end loop;
    end loop;
  end if;

  -- the nickname: 2 to 16 letters, numbers, spaces and a little punctuation, nothing rude
  if char_length(nick) not between 2 and 16 or nick !~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]*$' then
    raise exception 'Nicknames are 2 to 16 letters or numbers';
  end if;
  flat := translate(lower(nick), '013457@$', 'oieastas');
  flat := regexp_replace(flat, '[^a-z]', '', 'g');
  if exists (select 1 from hl_board_blocked b where position(b.word in flat) > 0) then
    raise exception 'Please pick a different nickname';
  end if;

  -- how often: one browser at most once a minute and 40 a day; one network at most 120 a day
  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception 'Unknown device'; end if;
  begin hdrs := current_setting('request.headers', true)::json; exception when others then hdrs := null; end;
  ip := coalesce(hdrs ->> 'cf-connecting-ip', split_part(coalesce(hdrs ->> 'x-forwarded-for', ''), ',', 1));
  iph := case when coalesce(btrim(ip), '') = '' then null else md5('hl_board:' || btrim(ip)) end;
  if exists (select 1 from hl_board where device = p_device and created_at > now() - interval '1 minute') then
    raise exception 'One round a minute, please';
  end if;
  if (select count(*) from hl_board where device = p_device and created_at > now() - interval '1 day') >= 40 then
    raise exception 'That''s enough rounds posted for today';
  end if;
  if iph is not null and (select count(*) from hl_board where ip_hash = iph and created_at > now() - interval '1 day') >= 120 then
    raise exception 'That''s enough rounds posted for today';
  end if;

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt, shots)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false), p_shots)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;


-- the best rounds on one course, now with the note
drop function if exists public.hl_board_top(text, int, text, int);
create or replace function public.hl_board_top(p_course text, p_holes int, p_input text default null, p_limit int default 20)
returns table (place bigint, nickname text, input text, strokes smallint, to_par int, played date, auto_putt boolean)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname), b.input) b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at, b.auto_putt
    from hl_board b
    where b.course = p_course and b.holes = p_holes and (p_input is null or b.input = p_input)
    order by lower(b.nickname), b.input, (b.strokes - b.par), b.created_at
  )
  select rank() over (order by tp), nickname, input, strokes, tp, created_at::date, auto_putt
  from best order by tp, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- the ghosts on one hole (1 = the first hole): each of the best few players' best round that has them
create or replace function public.hl_board_ghosts(p_course text, p_holes int, p_hole int, p_limit int default 4)
returns table (nickname text, input text, to_par int, shots jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname)) b.nickname, b.input, (b.strokes - b.par)::int as tp, b.created_at, b.shots -> (p_hole - 1) as hs
    from hl_board b
    where b.course = p_course and b.holes = p_holes and b.shots is not null and p_hole between 1 and p_holes
    order by lower(b.nickname), (b.strokes - b.par), b.created_at
  )
  select nickname, input, tp, hs from best
  where hs is not null and jsonb_typeof(hs) = 'array'
  order by tp, created_at limit least(greatest(coalesce(p_limit, 4), 1), 6);
$$;

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb) from public;
revoke all on function public.hl_board_ghosts(text, int, int, int) from public;
grant execute on function public.hl_board_ghosts(text, int, int, int) to anon, authenticated;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb) to anon, authenticated;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;


-- ======================= the replay bank =======================
create table if not exists public.hl_replays (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  course text not null,          -- the board key of the course (which nine too)
  course_name text not null,
  hole smallint not null,        -- 1 = the first hole of that board
  hole_no smallint not null,     -- the hole's own number on the course
  par smallint not null,
  title text not null,
  nickname text not null,
  input text not null,
  sig text,                      -- the hole's fingerprint when it was played, to tell if it has been changed since
  build text,                    -- the game's build that played it
  cond jsonb,                    -- the hole's light, weather, wind and tide
  data jsonb not null,           -- the ball's path and bounces
  device text not null,          -- the browser that saved it (never shown), so it can delete it
  ip_hash text
);
create index if not exists hl_replays_created on public.hl_replays (created_at desc);
create index if not exists hl_replays_course on public.hl_replays (course, hole);
create index if not exists hl_replays_nick on public.hl_replays (lower(nickname));
create index if not exists hl_replays_device on public.hl_replays (device, created_at);
alter table public.hl_replays enable row level security;
revoke all on public.hl_replays from anon, authenticated;

create or replace function public.hl_replay_save(
  p_course text, p_course_name text, p_hole int, p_hole_no int, p_par int, p_title text, p_nickname text,
  p_input text, p_device text, p_sig text, p_build text, p_cond jsonb, p_data jsonb
) returns bigint
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  ttl text := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
  flat text; flat2 text; hdrs json; ip text; iph text; new_id bigint; np int;
begin
  if p_course is null or p_course !~ '^[a-z0-9][a-z0-9:_-]{0,39}$' then raise exception 'Unknown course'; end if;
  if p_course_name is null or char_length(btrim(p_course_name)) not between 1 and 60 then raise exception 'Unknown course'; end if;
  if p_hole is null or p_hole not between 1 and 18 or p_hole_no is null or p_hole_no not between 1 and 18 then raise exception 'Unknown hole'; end if;
  if p_par is null or p_par not between 3 and 6 then raise exception 'Unknown hole'; end if;
  if p_input is null or p_input not in ('keys', 'stick', 'club') then raise exception 'Unknown way of playing'; end if;
  if p_sig is not null and p_sig !~ '^[a-z0-9]{1,16}$' then raise exception 'Unknown hole'; end if;
  if p_build is not null and p_build !~ '^[0-9.]{1,16}$' then raise exception 'Unknown build'; end if;

  -- the title: 2 to 40 letters, numbers, spaces and a little punctuation
  if char_length(ttl) not between 2 and 40 or ttl !~ '^[[:alnum:]][[:alnum:] .,''!?&():#/+-]*$' then
    raise exception 'Titles are 2 to 40 letters or numbers';
  end if;
  -- the nickname: the leaderboard's rules
  if char_length(nick) not between 2 and 16 or nick !~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]*$' then
    raise exception 'Nicknames are 2 to 16 letters or numbers';
  end if;
  flat := regexp_replace(translate(lower(nick), '013457@$', 'oieastas'), '[^a-z]', '', 'g');
  flat2 := regexp_replace(translate(lower(ttl), '013457@$', 'oieastas'), '[^a-z]', '', 'g');
  if to_regclass('public.hl_board_blocked') is not null and exists (select 1 from hl_board_blocked b where position(b.word in flat) > 0) then
    raise exception 'Please pick a different nickname';
  end if;
  if to_regclass('public.hl_board_blocked') is not null and exists (select 1 from hl_board_blocked b where position(b.word in flat2) > 0) then
    raise exception 'Please pick a different title';
  end if;

  -- the replay itself: a small object; its path a flat list of whole numbers (at most 8000), its bounces a short list
  if p_data is null or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 40000 or octet_length(p_data::text) > 60000 then raise exception 'That replay is too big to save'; end if;
  if jsonb_typeof(p_data -> 'p') <> 'array' then raise exception 'That replay can''t be read'; end if;
  np := jsonb_array_length(p_data -> 'p');
  if np < 8 or np > 8000 or np % 4 <> 0 or jsonb_path_exists(p_data, '$.p[*] ? (@.type() != "number")') then raise exception 'That replay can''t be read'; end if;
  if p_data ? 'e' and (jsonb_typeof(p_data -> 'e') <> 'array' or jsonb_array_length(p_data -> 'e') > 200) then raise exception 'That replay can''t be read'; end if;
  if p_cond is not null and (jsonb_typeof(p_cond) <> 'object' or octet_length(p_cond::text) > 1500) then raise exception 'That replay can''t be read'; end if;

  -- how often: one browser at most one a quarter minute, 30 a day and 200 kept; one network 100 a day; 20000 in all
  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception 'Unknown device'; end if;
  begin hdrs := current_setting('request.headers', true)::json; exception when others then hdrs := null; end;
  ip := coalesce(hdrs ->> 'cf-connecting-ip', split_part(coalesce(hdrs ->> 'x-forwarded-for', ''), ',', 1));
  iph := case when coalesce(btrim(ip), '') = '' then null else md5('hl_replay:' || btrim(ip)) end;
  if exists (select 1 from hl_replays where device = p_device and created_at > now() - interval '15 seconds') then
    raise exception 'One replay every few seconds, please';
  end if;
  if (select count(*) from hl_replays where device = p_device and created_at > now() - interval '1 day') >= 30 then
    raise exception 'That''s enough replays saved for today';
  end if;
  if (select count(*) from hl_replays where device = p_device) >= 200 then
    raise exception 'This device has 200 replays saved. Delete a few to save more';
  end if;
  if iph is not null and (select count(*) from hl_replays where ip_hash = iph and created_at > now() - interval '1 day') >= 100 then
    raise exception 'That''s enough replays saved for today';
  end if;
  if (select count(*) from hl_replays) >= 20000 then raise exception 'The replay bank is full'; end if;

  insert into hl_replays (course, course_name, hole, hole_no, par, title, nickname, input, sig, build, cond, data, device, ip_hash)
  values (p_course, btrim(p_course_name), p_hole, p_hole_no, p_par, ttl, nick, p_input, p_sig, p_build, p_cond, p_data, p_device, iph)
  returning id into new_id;
  return new_id;
end;
$$;

-- the list: newest first, or by player, or by course; optionally one course or one player; no paths, no devices
create or replace function public.hl_replay_list(p_sort text default 'date', p_course text default null, p_nickname text default null, p_limit int default 40, p_offset int default 0)
returns table (id bigint, created_at timestamptz, course text, course_name text, hole smallint, hole_no smallint, par smallint, title text, nickname text, input text, sig text, build text)
language sql stable security definer set search_path = public, pg_temp
as $$
  select r.id, r.created_at, r.course, r.course_name, r.hole, r.hole_no, r.par, r.title, r.nickname, r.input, r.sig, r.build
  from hl_replays r
  where (p_course is null or r.course = p_course) and (p_nickname is null or lower(r.nickname) = lower(p_nickname))
  order by
    case when p_sort = 'player' then lower(r.nickname) when p_sort = 'course' then lower(r.course_name) end nulls last,
    case when p_sort = 'course' then r.hole end nulls last,
    r.created_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 100) offset least(greatest(coalesce(p_offset, 0), 0), 20000);
$$;

-- one replay to watch
create or replace function public.hl_replay_get(p_id bigint)
returns table (id bigint, created_at timestamptz, course text, course_name text, hole smallint, hole_no smallint, par smallint, title text, nickname text, input text, sig text, build text, cond jsonb, data jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  select r.id, r.created_at, r.course, r.course_name, r.hole, r.hole_no, r.par, r.title, r.nickname, r.input, r.sig, r.build, r.cond, r.data
  from hl_replays r where r.id = p_id;
$$;

-- delete one: only from the browser that saved it
create or replace function public.hl_replay_delete(p_id bigint, p_device text)
returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if p_device is null or char_length(p_device) not between 8 and 64 then return false; end if;
  delete from hl_replays where id = p_id and device = p_device;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.hl_replay_save(text, text, int, int, int, text, text, text, text, text, text, jsonb, jsonb) from public;
revoke all on function public.hl_replay_list(text, text, text, int, int) from public;
revoke all on function public.hl_replay_get(bigint) from public;
revoke all on function public.hl_replay_delete(bigint, text) from public;
grant execute on function public.hl_replay_save(text, text, int, int, int, text, text, text, text, text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.hl_replay_list(text, text, text, int, int) to anon, authenticated;
grant execute on function public.hl_replay_get(bigint) to anon, authenticated;
grant execute on function public.hl_replay_delete(bigint, text) to anon, authenticated;

-- ask the server to pick up the changed functions straight away
notify pgrst, 'reload schema';
