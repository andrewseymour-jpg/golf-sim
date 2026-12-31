-- Cozy Links: every score on all-time leaderboards, a level on every score, and ghost holes.
-- This takes the place of levels.sql: it works whether or not levels.sql was run, and running it again is harmless.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.
--
-- What it changes, and nothing else:
--  * Course scores (hl_board) get three notes on each new round: its level (Beginner, Intermediate or Advanced),
--    the conditions it was played in (wind, greens, fairways), and each hole's print, so a hole's ghosts can come
--    from every round that played it. Rounds already posted keep every score, place and date, with no level.
--  * Practice game scores (hl_practice) get the level too. Scores already posted stay as they are.
--  * New functions read every posted round for a course or nine, and every posted game score, a page at a time,
--    and the five best plays of a hole at a level, way of playing and conditions.
--  * The practice games' week now changes at midnight on Monday in Halifax, as the game's does (it was midnight UTC).
-- Nothing is deleted: no table, row or score. Old versions of the posting functions are replaced by the new ones,
-- with the same checks and limits, and who can read or post is unchanged. The game keeps posting before and after
-- this is run.

-- the notes on each round
alter table public.hl_board add column if not exists kb_shots smallint not null default 0;
alter table public.hl_board add column if not exists taken_back smallint not null default 0;
alter table public.hl_board add column if not exists auto_putt boolean not null default false;
alter table public.hl_board add column if not exists shots jsonb;
alter table public.hl_board add column if not exists level text;
alter table public.hl_board add column if not exists cond text;
alter table public.hl_board add column if not exists prints text[];
alter table public.hl_practice add column if not exists level text;
create index if not exists hl_board_prints on public.hl_board using gin (prints);
create index if not exists hl_practice_game on public.hl_practice (game, score desc, created_at);

-- the practice games' week, counted from Monday, December 28, 2026 (week 1000), changing at midnight in Halifax
create or replace function public.hl_practice_week_now() returns int
language sql stable set search_path = public, pg_temp
as $$ select 1000 + floor(((now() at time zone 'America/Halifax')::date - date '2026-12-28') / 7.0)::int; $$;

-- posting a round: the same checks as before, with the level, the conditions and the holes' prints
-- (one version of the function only: the older ones are replaced)
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int, text);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false, p_shots jsonb default null,
  p_kb_shots int default 0, p_taken_back int default 0, p_level text default null,
  p_cond text default null, p_prints text[] default null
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
  -- the level the round was played at (Beginner, Intermediate, Advanced or Custom); none from older builds
  if p_level is not null and p_level not in ('beginner', 'intermediate', 'advanced') then raise exception 'Unknown level'; end if;
  -- the conditions the round was played in (wind, greens, fairways), for the ghosts: a short code like w:light,g:medium,f:normal
  if p_cond is not null and p_cond !~ '^[a-z0-9:,._-]{1,60}$' then raise exception 'Unknown conditions'; end if;
  -- each hole's print (its course and the shape of its holes), so a hole's ghosts come from every round that played it
  if p_prints is not null then
    if coalesce(array_length(p_prints, 1), 0) <> n then raise exception 'The holes don''t match the card'; end if;
    for i in 1 .. n loop
      if p_prints[i] is null or p_prints[i] !~ '^[a-z0-9._:-]{3,48}$' then raise exception 'The holes don''t match the card'; end if;
    end loop;
  end if;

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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt, shots, kb_shots, taken_back, level, cond, prints)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false), p_shots, kb, p_taken_back, p_level, p_cond, p_prints)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;

-- the best round per nickname and way of playing on one board (the weekly challenge uses this), with its level
drop function if exists public.hl_board_top(text, int, text, int);
create or replace function public.hl_board_top(p_course text, p_holes int, p_input text default null, p_limit int default 20)
returns table (place bigint, nickname text, input text, strokes smallint, to_par int, played date, auto_putt boolean, kb_shots smallint, taken_back smallint, level text)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname), b.input) b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at, b.auto_putt, b.kb_shots, b.taken_back, b.level
    from hl_board b
    where b.course = p_course and b.holes = p_holes and (p_input is null or b.input = p_input)
    order by lower(b.nickname), b.input, (b.strokes - b.par), b.kb_shots + b.taken_back, b.created_at
  )
  select rank() over (order by tp), nickname, input, strokes, tp, created_at::date, auto_putt, kb_shots, taken_back, level
  from best order by tp, kb_shots + taken_back, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

-- every round ever posted on a course or nine (its own board and the challenge boards that played it), best first,
-- a page at a time; total is how many there are in all
create or replace function public.hl_board_all(p_courses text[], p_holes int, p_input text default null, p_level text default null, p_offset int default 0, p_limit int default 100)
returns table (place bigint, total bigint, course text, nickname text, input text, strokes smallint, to_par int, played date, auto_putt boolean, kb_shots smallint, taken_back smallint, level text)
language sql stable security definer set search_path = public, pg_temp
as $$
  with r as (
    select b.course, b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at, b.auto_putt, b.kb_shots, b.taken_back, b.level
    from hl_board b
    where b.course = any (p_courses[1:20]) and b.holes = p_holes and (p_input is null or b.input = p_input) and (p_level is null or b.level = p_level)
  )
  select rank() over (order by tp), count(*) over (), course, nickname, input, strokes, tp, created_at::date, auto_putt, kb_shots, taken_back, level
  from r order by tp, kb_shots + taken_back, created_at
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

-- a hole's ghosts: the five best plays of that hole (its print) at one level, way of playing and conditions, each
-- the whole hole, shot by shot; fewest strokes first, then the better round to par, then the newer round
create or replace function public.hl_board_hole_ghosts(p_print text, p_input text, p_level text, p_cond text, p_limit int default 5)
returns table (nickname text, input text, strokes int, to_par int, holes smallint, played date, shots jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  select g.nickname, g.input, g.hs, g.tp, g.holes, g.created_at::date, g.pts from (
    select b.nickname, b.input, b.holes, (b.strokes - b.par)::int as tp, b.created_at,
           b.card[array_position(b.prints, p_print)]::int as hs, b.shots -> (array_position(b.prints, p_print) - 1) as pts
    from hl_board b
    where b.prints @> array[p_print] and b.input = p_input and b.level = p_level and b.cond = p_cond and b.shots is not null
  ) g
  where g.pts is not null and jsonb_typeof(g.pts) = 'array' and jsonb_array_length(g.pts) > 0
  order by g.hs, g.tp, g.created_at desc limit least(greatest(coalesce(p_limit, 5), 1), 8);
$$;

-- posting a practice game's score: the same checks as before, with the level
drop function if exists public.hl_practice_submit(text, int, text, text, int[], int, text);
create or replace function public.hl_practice_submit(
  p_game text, p_week int, p_nickname text, p_input text, p_shots int[], p_seconds int, p_device text, p_level text default null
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
  if p_level is not null and p_level not in ('beginner', 'intermediate', 'advanced') then raise exception 'Unknown level'; end if;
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

  insert into hl_practice (game, week, nickname, input, score, shots, seconds, device, ip_hash, level)
  values (p_game, p_week, nick, p_input, total, p_shots, p_seconds, p_device, iph, p_level);
  select 1 + count(*) into place from (
    select distinct on (lower(b.nickname)) b.score from hl_practice b
    where b.game = p_game and b.week = p_week and lower(b.nickname) <> lower(nick)
    order by lower(b.nickname), b.score desc) o
  where o.score > total;
  return place;
end;
$$;

-- every practice game score ever posted, any week, highest first, a page at a time
create or replace function public.hl_practice_all(p_game text, p_input text default null, p_level text default null, p_offset int default 0, p_limit int default 100)
returns table (place bigint, total bigint, nickname text, input text, score int, shots int[], week int, played date, level text)
language sql stable security definer set search_path = public, pg_temp
as $$
  select rank() over (order by b.score desc), count(*) over (), b.nickname, b.input, b.score, b.shots, b.week, b.created_at::date, b.level
  from hl_practice b
  where b.game = p_game and (p_input is null or b.input = p_input) and (p_level is null or b.level = p_level)
  order by b.score desc, b.created_at
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int, text, text, text[]) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int, text, text, text[]) to anon, authenticated;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;
revoke all on function public.hl_board_all(text[], int, text, text, int, int) from public;
grant execute on function public.hl_board_all(text[], int, text, text, int, int) to anon, authenticated;
revoke all on function public.hl_board_hole_ghosts(text, text, text, text, int) from public;
grant execute on function public.hl_board_hole_ghosts(text, text, text, text, int) to anon, authenticated;
revoke all on function public.hl_practice_submit(text, int, text, text, int[], int, text, text) from public;
grant execute on function public.hl_practice_submit(text, int, text, text, int[], int, text, text) to anon, authenticated;
revoke all on function public.hl_practice_all(text, text, text, int, int) from public;
grant execute on function public.hl_practice_all(text, text, text, int, int) to anon, authenticated;

-- ask the server to pick up the changed functions straight away
notify pgrst, 'reload schema';
