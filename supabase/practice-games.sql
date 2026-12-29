-- Cozy Links: the practice games' weekly leaderboard, and keyboard shots on the course leaderboard.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. It is everything in keyboard-shots.sql
-- too, so you don't need to run that one as well; if you already ran it, this is still fine. Running it again is
-- harmless. It changes only the golf tables (hl_board, hl_match_player where online matches are set up, and a new
-- hl_practice); the monthly challenge's rounds and its leaderboard are left as they are, and nothing else in the
-- project is touched. Online play in the practice games needs nothing from this script.
--
-- Part 1, keyboard shots and shots taken back: a round played with the camera where Space was used for a few shots
-- keeps its stick or club badge, and its score gets an asterisk: "*keyboard used for 2 shots". A shot taken back
-- with "Not a swing" (the camera read something that wasn't a swing) is noted the same way: "*1 shot taken back".
-- Part 2, the practice games: one field a week for each game, the same for everyone; a nickname's best score that
-- week counts. Scores are checked for size and shape (the right number of balls, each one possible), and a browser
-- can post once a minute.

-- ======================================== part 1: keyboard shots ========================================
alter table public.hl_board add column if not exists kb_shots smallint not null default 0;
alter table public.hl_board add column if not exists taken_back smallint not null default 0;

-- posting a round: the same checks as before, and the keyboard count (one version of the function only)
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false, p_shots jsonb default null,
  p_kb_shots int default 0, p_taken_back int default 0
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
  h jsonb; pt jsonb; kb int := 0;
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

  -- keyboard shots in a camera round (none on a keyboard round): never more than the round's strokes
  if p_kb_shots is null or p_kb_shots < 0 or p_kb_shots > v_strokes then raise exception 'The keyboard shots don''t match the card'; end if;
  if p_input = 'keys' then kb := 0; else kb := p_kb_shots; end if;
  -- shots taken back with "Not a swing": a count, at most 30 in a round
  if p_taken_back is null or p_taken_back < 0 or p_taken_back > 30 then raise exception 'The shots taken back don''t look right'; end if;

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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt, shots, kb_shots, taken_back)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false), p_shots, kb, p_taken_back)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;


-- the best rounds on one course, with the count
drop function if exists public.hl_board_top(text, int, text, int);
create or replace function public.hl_board_top(p_course text, p_holes int, p_input text default null, p_limit int default 20)
returns table (place bigint, nickname text, input text, strokes smallint, to_par int, played date, auto_putt boolean, kb_shots smallint, taken_back smallint)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname), b.input) b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at, b.auto_putt, b.kb_shots, b.taken_back
    from hl_board b
    where b.course = p_course and b.holes = p_holes and (p_input is null or b.input = p_input)
    order by lower(b.nickname), b.input, (b.strokes - b.par), b.kb_shots + b.taken_back, b.created_at
  )
  select rank() over (order by tp), nickname, input, strokes, tp, created_at::date, auto_putt, kb_shots, taken_back
  from best order by tp, kb_shots + taken_back, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int) to anon, authenticated;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;

-- online matches (only if they are set up in this project): the count on each player's card (allowing for the hole
-- being played, whose strokes aren't on the card yet)
do $f$
begin
  if to_regclass('public.hl_match_player') is null then return; end if;
  alter table public.hl_match_player add column if not exists kb_shots smallint not null default 0;
  drop function if exists public.hl_match_play(text, text, text, text, int[], boolean);
  execute 'create or replace function public.hl_match_play(
  p_code text, p_device text, p_nickname text, p_input text, p_card int[], p_done boolean,
  p_kb_shots int default 0
) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  m hl_match%rowtype;
  n int := coalesce(array_length(p_card, 1), 0);
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''''), ''\s+'', '' '', ''g''));
  flat text; i int; cur hl_match_player%rowtype;
begin
  select * into m from hl_match where code = p_code;
  if not found then raise exception ''There''''s no match with that code''; end if;
  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception ''Unknown device''; end if;
  if p_input is null or p_input not in (''keys'', ''stick'', ''club'') then raise exception ''Unknown way of playing''; end if;
  if char_length(nick) not between 2 and 16 or nick !~ ''^[A-Za-z0-9][A-Za-z0-9 ._''''-]*$'' then
    raise exception ''Nicknames are 2 to 16 letters or numbers'';
  end if;
  flat := regexp_replace(translate(lower(nick), ''013457@$'', ''oieastas''), ''[^a-z]'', '''', ''g'');
  if to_regclass(''public.hl_board_blocked'') is not null
     and exists (select 1 from hl_board_blocked b where position(b.word in flat) > 0) then
    raise exception ''Please pick a different nickname'';
  end if;
  if n > m.holes then raise exception ''The card has too many holes''; end if;
  for i in 1 .. n loop
    if p_card[i] is null or p_card[i] < greatest(1, m.pars[i] - 3) or p_card[i] > greatest(10, m.pars[i] + 5) then
      raise exception ''Hole % has a score that can''''t happen'', i;
    end if;
  end loop;
  if coalesce(p_done, false) and n <> m.holes then raise exception ''The round isn''''t finished''; end if;
  if p_kb_shots is null or p_kb_shots < 0 or p_kb_shots > (select coalesce(sum(v), 0) from unnest(p_card) v) + 15 then raise exception ''The keyboard shots don''''t match the card''; end if;

  select * into cur from hl_match_player where code = p_code and device = p_device;
  if found then
    if cur.done then raise exception ''Your round in this match is already in''; end if;
    if cur.updated_at > now() - interval ''2 seconds'' then raise exception ''One update every few seconds, please''; end if;
  elsif (select count(*) from hl_match_player where code = p_code) >= 8 then
    raise exception ''This match is full (8 players)'';
  end if;
  begin
    insert into hl_match_player (code, device, nickname, input, card, done, updated_at, kb_shots)
    values (p_code, p_device, nick, p_input, p_card::smallint[], coalesce(p_done, false), now(), case when p_input = ''keys'' then 0 else p_kb_shots end)
    on conflict (code, device) do update set nickname = excluded.nickname, input = excluded.input, card = excluded.card, done = excluded.done, updated_at = now(), kb_shots = excluded.kb_shots;
  exception when unique_violation then
    raise exception ''Someone in this match already has that nickname'';
  end;
end;
$$;
';
  execute 'create or replace function public.hl_match_get(p_code text)
returns json
language sql stable security definer set search_path = public, pg_temp
as $$
  select json_build_object(
    ''code'', m.code, ''course'', m.course, ''course_name'', m.course_name, ''holes'', m.holes, ''pars'', m.pars,
    ''setup'', m.setup, ''created_at'', m.created_at,
    ''players'', coalesce((select json_agg(json_build_object(''nickname'', p.nickname, ''input'', p.input, ''card'', p.card, ''done'', p.done, ''updated_at'', p.updated_at, ''kb_shots'', p.kb_shots) order by p.updated_at)
                         from hl_match_player p where p.code = m.code), ''[]''::json))
  from hl_match m where m.code = upper(btrim(coalesce(p_code, '''')));
$$;
';
  revoke all on function public.hl_match_play(text, text, text, text, int[], boolean, int) from public;
  grant execute on function public.hl_match_play(text, text, text, text, int[], boolean, int) to anon, authenticated;
  revoke all on function public.hl_match_get(text) from public;
  grant execute on function public.hl_match_get(text) to anon, authenticated;
end
$f$;

-- ======================================== part 2: the practice games ========================================
create table if not exists public.hl_practice (
  id bigserial primary key,
  game text not null,
  week int not null,
  nickname text not null,
  input text not null,
  score int not null,
  shots int[] not null,
  seconds int not null,
  device text not null,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists hl_practice_week on public.hl_practice (game, week, score desc);
alter table public.hl_practice enable row level security;   -- no policies: read and written only through the two functions below
revoke all on table public.hl_practice from anon, authenticated;

-- the week a practice field belongs to: weeks counted from Monday December 28, 2026 (week 1000), as the game does
create or replace function public.hl_practice_week_now() returns int
language sql stable set search_path = public, pg_temp
as $$ select 1000 + floor(extract(epoch from (now() - timestamptz '2026-12-28 00:00:00+00')) / (7 * 86400))::int; $$;

-- posting a score: glass (the glass field), flags, poker
create or replace function public.hl_practice_submit(
  p_game text, p_week int, p_nickname text, p_input text, p_shots int[], p_seconds int, p_device text
) returns integer
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  n int := coalesce(array_length(p_shots, 1), 0);
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  flat text; total int := 0; i int; cap int; lo int; hi int;
  hdrs json; ip text; iph text; place int; wk int := hl_practice_week_now();
begin
  if p_game is null or p_game not in ('glass', 'flags', 'poker') then raise exception 'Unknown game'; end if;
  -- this week's field, or last week's if it was finished just after the change
  if p_week is null or p_week not in (wk, wk - 1) then raise exception 'That field isn''t this week''s'; end if;
  if p_input is null or p_input not in ('keys', 'stick', 'club') then raise exception 'Unknown way of playing'; end if;
  -- how many balls, and the most one ball can score
  if p_game = 'glass' then lo := 8; hi := 14; cap := 20000;
  elsif p_game = 'flags' then lo := 5; hi := 12; cap := 100;
  else lo := 5; hi := 9; cap := 1000; end if;
  if n < lo or n > hi then raise exception 'The score doesn''t match the game'; end if;
  for i in 1 .. n loop
    if p_shots[i] is null or p_shots[i] < 0 or p_shots[i] > cap then raise exception 'The score doesn''t match the game'; end if;
    total := total + p_shots[i];
  end loop;
  if p_seconds is null or p_seconds < n * 6 or p_seconds > 86400 then raise exception 'That game was too quick to be real'; end if;

  if char_length(nick) not between 2 and 16 or nick !~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]*$' then
    raise exception 'Nicknames are 2 to 16 letters or numbers';
  end if;
  flat := regexp_replace(translate(lower(nick), '013457@$', 'oieastas'), '[^a-z]', '', 'g');
  if to_regclass('public.hl_board_blocked') is not null
     and exists (select 1 from hl_board_blocked b where position(b.word in flat) > 0) then
    raise exception 'Please pick a different nickname';
  end if;

  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception 'Unknown device'; end if;
  begin hdrs := current_setting('request.headers', true)::json; exception when others then hdrs := null; end;
  ip := coalesce(hdrs ->> 'cf-connecting-ip', split_part(coalesce(hdrs ->> 'x-forwarded-for', ''), ',', 1));
  iph := case when coalesce(btrim(ip), '') = '' then null else md5('hl_practice:' || btrim(ip)) end;
  if exists (select 1 from hl_practice where device = p_device and created_at > now() - interval '1 minute') then
    raise exception 'One score a minute, please';
  end if;
  if (select count(*) from hl_practice where device = p_device and created_at > now() - interval '1 day') >= 60 then
    raise exception 'That''s enough scores posted for today';
  end if;
  if iph is not null and (select count(*) from hl_practice where ip_hash = iph and created_at > now() - interval '1 day') >= 150 then
    raise exception 'That''s enough scores posted for today';
  end if;

  insert into hl_practice (game, week, nickname, input, score, shots, seconds, device, ip_hash)
  values (p_game, p_week, nick, p_input, total, p_shots, p_seconds, p_device, iph);
  select 1 + count(*) into place from (
    select distinct on (lower(b.nickname)) b.score from hl_practice b
    where b.game = p_game and b.week = p_week and lower(b.nickname) <> lower(nick)
    order by lower(b.nickname), b.score desc) o
  where o.score > total;
  return place;
end;
$$;

-- the week's best scores, one line a nickname (its best), highest first
create or replace function public.hl_practice_top(p_game text, p_week int, p_limit int default 20)
returns table (place bigint, nickname text, input text, score int, shots int[], played date)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname)) b.nickname, b.input, b.score, b.shots, b.created_at
    from hl_practice b where b.game = p_game and b.week = p_week
    order by lower(b.nickname), b.score desc, b.created_at
  )
  select rank() over (order by score desc), nickname, input, score, shots, created_at::date
  from best order by score desc, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.hl_practice_submit(text, int, text, text, int[], int, text) from public;
grant execute on function public.hl_practice_submit(text, int, text, text, int[], int, text) to anon, authenticated;
revoke all on function public.hl_practice_top(text, int, int) from public;
grant execute on function public.hl_practice_top(text, int, int) to anon, authenticated;

-- ask the server to pick up the changed functions straight away
notify pgrst, 'reload schema';
