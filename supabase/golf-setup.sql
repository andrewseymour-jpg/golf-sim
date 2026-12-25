-- Home Links: one setup script for the online parts of the game.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. It's safe to run more than once, and
-- safe whether or not you already ran the leaderboard script on its own. It makes:
--   1. the global leaderboard (everything named hl_board), and
--   2. online matches you play in your own time (everything named hl_match).
-- Nothing here touches the class games, and none of it needs sign-ins of any kind.

-- Home Links: global leaderboard.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it again is harmless.
--
-- What it makes, and nothing else: one table (hl_board), one table of blocked words (hl_board_blocked) and
-- two functions (hl_board_submit, hl_board_top). Every name starts with hl_board, so it can't touch the
-- class games or anything else in the project. It needs no sign-ins of any kind, anonymous ones included.
--
-- How it's protected: the tables are locked (row level security on, no policies, no table rights for the
-- public key), so the game can't read or write them directly. Scores go in only through hl_board_submit,
-- which checks every round (nickname, holes, par, each hole's score, time taken) and limits how often one
-- browser or one network can post. Scores come out only through hl_board_top, which returns nicknames,
-- badges and scores and nothing else.
--
-- A browser game can't prove a score is honest: someone determined could still post a made-up round that
-- passes the checks. If that happens, delete the row in Table Editor > hl_board.

create table if not exists public.hl_board (
  id bigint generated always as identity primary key,
  course text not null check (course ~ '^[a-z0-9][a-z0-9:_-]{0,39}$'),
  course_name text not null check (char_length(course_name) between 1 and 60),
  holes smallint not null check (holes between 1 and 18),
  nickname text not null check (char_length(nickname) between 2 and 16),
  input text not null check (input in ('keys', 'stick', 'club')),
  strokes smallint not null check (strokes between 1 and 300),
  par smallint not null check (par between 3 and 108),
  card smallint[] not null,
  pars smallint[] not null,
  seconds integer not null,
  device text not null check (char_length(device) between 8 and 64),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists hl_board_rank on public.hl_board (course, holes, (strokes - par), created_at);
create index if not exists hl_board_device on public.hl_board (device, created_at desc);
create index if not exists hl_board_ip on public.hl_board (ip_hash, created_at desc);

-- words a nickname may not contain (letters only, lower case). Add your own in Table Editor > hl_board_blocked.
create table if not exists public.hl_board_blocked (word text primary key check (word ~ '^[a-z]{3,20}$'));
insert into public.hl_board_blocked (word) values
  ('fuck'), ('shit'), ('bitch'), ('cunt'), ('dick'), ('cock'), ('pussy'), ('penis'), ('vagina'), ('boob'),
  ('slut'), ('whore'), ('bastard'), ('asshole'), ('wank'), ('twat'), ('porn'), ('sex'), ('nazi'), ('hitler'),
  ('rape'), ('nigg'), ('fag'), ('retard'), ('kkk')
on conflict do nothing;

alter table public.hl_board enable row level security;
alter table public.hl_board_blocked enable row level security;
revoke all on public.hl_board from anon, authenticated;
revoke all on public.hl_board_blocked from anon, authenticated;

-- Post a finished round. Returns the round's place on its board, or raises an error that says what's wrong.
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text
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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;

-- The best rounds on one course: each nickname's best with each way of playing, lowest score first.
-- p_input: 'keys', 'stick', 'club', or null for all of them.
create or replace function public.hl_board_top(p_course text, p_holes int, p_input text default null, p_limit int default 20)
returns table (place bigint, nickname text, input text, strokes smallint, to_par int, played date)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname), b.input) b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at
    from hl_board b
    where b.course = p_course and b.holes = p_holes and (p_input is null or b.input = p_input)
    order by lower(b.nickname), b.input, (b.strokes - b.par), b.created_at
  )
  select rank() over (order by tp), nickname, input, strokes, tp, created_at::date
  from best order by tp, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text) from public;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text) to anon, authenticated;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;


-- Home Links: online matches (play with people in other places, live or in your own time).
--
-- What it makes, and nothing else: two tables (hl_match, hl_match_player) and three functions (hl_match_create,
-- hl_match_get, hl_match_play). Every name starts with hl_, so it can't touch the class games or anything else in
-- the project. It needs no sign-ins of any kind, anonymous ones included. Running it again is harmless.
--
-- How it's protected, the same way as the leaderboard: the tables are locked (row level security on, no policies,
-- no table rights for the public key). A match is made only through hl_match_create, a player's card is kept only
-- through hl_match_play (which checks every score and limits how often one browser can post), and a match is read
-- only through hl_match_get, which returns nicknames, how they played and their scores, nothing else.
-- Matches older than 60 days are cleared away when new ones are made.
--
-- Playing live at the same time needs none of this (it goes over Realtime). These tables are for playing in your
-- own time: the match keeps everyone's card, so it can show whose score is in and who won once all are done.

create table if not exists public.hl_match (
  code text primary key check (code ~ '^[A-Z]{5}$'),
  course text not null check (course ~ '^[a-z0-9][a-z0-9:_-]{0,39}$'),
  course_name text not null check (char_length(course_name) between 1 and 60),
  holes smallint not null check (holes between 1 and 18),
  pars smallint[] not null,
  setup jsonb not null check (octet_length(setup::text) <= 1500),
  device text not null check (char_length(device) between 8 and 64),
  created_at timestamptz not null default now()
);
create index if not exists hl_match_by_device on public.hl_match (device, created_at desc);
create index if not exists hl_match_by_age on public.hl_match (created_at);

create table if not exists public.hl_match_player (
  code text not null references public.hl_match (code) on delete cascade,
  device text not null check (char_length(device) between 8 and 64),
  nickname text not null check (char_length(nickname) between 2 and 16),
  input text not null check (input in ('keys', 'stick', 'club')),
  card smallint[] not null default '{}',
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (code, device)
);
create unique index if not exists hl_match_player_nick on public.hl_match_player (code, lower(nickname));

alter table public.hl_match enable row level security;
alter table public.hl_match_player enable row level security;
revoke all on public.hl_match from anon, authenticated;
revoke all on public.hl_match_player from anon, authenticated;

-- Make a match. Returns its code, or raises an error that says what's wrong (a code already taken: try another).
create or replace function public.hl_match_create(
  p_code text, p_course text, p_course_name text, p_pars int[], p_setup jsonb, p_device text
) returns text
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := coalesce(array_length(p_pars, 1), 0); i int;
begin
  if p_code is null or p_code !~ '^[A-Z]{5}$' then raise exception 'Match codes are 5 letters'; end if;
  if p_course is null or p_course !~ '^[a-z0-9][a-z0-9:_-]{0,39}$' then raise exception 'Unknown course'; end if;
  if p_course_name is null or char_length(btrim(p_course_name)) not between 1 and 60 then raise exception 'Unknown course'; end if;
  if n < 1 or n > 18 then raise exception 'A match is 1 to 18 holes'; end if;
  for i in 1 .. n loop if p_pars[i] is null or p_pars[i] not between 3 and 6 then raise exception 'The course has a wrong par'; end if; end loop;
  if p_setup is null or jsonb_typeof(p_setup) <> 'object' or octet_length(p_setup::text) > 1500 then raise exception 'The match settings are not right'; end if;
  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception 'Unknown device'; end if;
  if (select count(*) from hl_match where device = p_device and created_at > now() - interval '1 day') >= 30 then
    raise exception 'That''s enough matches started for today';
  end if;
  delete from hl_match where created_at < now() - interval '60 days';
  if exists (select 1 from hl_match where code = p_code) then raise exception 'That code is taken'; end if;
  insert into hl_match (code, course, course_name, holes, pars, setup, device)
  values (p_code, p_course, btrim(p_course_name), n, p_pars::smallint[], p_setup, p_device);
  return p_code;
end;
$$;

-- A match and everyone's card so far, or null if there's no such match.
create or replace function public.hl_match_get(p_code text)
returns json
language sql stable security definer set search_path = public, pg_temp
as $$
  select json_build_object(
    'code', m.code, 'course', m.course, 'course_name', m.course_name, 'holes', m.holes, 'pars', m.pars,
    'setup', m.setup, 'created_at', m.created_at,
    'players', coalesce((select json_agg(json_build_object('nickname', p.nickname, 'input', p.input, 'card', p.card, 'done', p.done, 'updated_at', p.updated_at) order by p.updated_at)
                         from hl_match_player p where p.code = m.code), '[]'::json))
  from hl_match m where m.code = upper(btrim(coalesce(p_code, '')));
$$;

-- Keep a player's card: called as they finish each hole, and with p_done once the round is over.
create or replace function public.hl_match_play(
  p_code text, p_device text, p_nickname text, p_input text, p_card int[], p_done boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  m hl_match%rowtype;
  n int := coalesce(array_length(p_card, 1), 0);
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  flat text; i int; cur hl_match_player%rowtype;
begin
  select * into m from hl_match where code = p_code;
  if not found then raise exception 'There''s no match with that code'; end if;
  if p_device is null or char_length(p_device) not between 8 and 64 then raise exception 'Unknown device'; end if;
  if p_input is null or p_input not in ('keys', 'stick', 'club') then raise exception 'Unknown way of playing'; end if;
  if char_length(nick) not between 2 and 16 or nick !~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]*$' then
    raise exception 'Nicknames are 2 to 16 letters or numbers';
  end if;
  flat := regexp_replace(translate(lower(nick), '013457@$', 'oieastas'), '[^a-z]', '', 'g');
  if to_regclass('public.hl_board_blocked') is not null
     and exists (select 1 from hl_board_blocked b where position(b.word in flat) > 0) then
    raise exception 'Please pick a different nickname';
  end if;
  if n > m.holes then raise exception 'The card has too many holes'; end if;
  for i in 1 .. n loop
    if p_card[i] is null or p_card[i] < greatest(1, m.pars[i] - 3) or p_card[i] > greatest(10, m.pars[i] + 5) then
      raise exception 'Hole % has a score that can''t happen', i;
    end if;
  end loop;
  if coalesce(p_done, false) and n <> m.holes then raise exception 'The round isn''t finished'; end if;

  select * into cur from hl_match_player where code = p_code and device = p_device;
  if found then
    if cur.done then raise exception 'Your round in this match is already in'; end if;
    if cur.updated_at > now() - interval '2 seconds' then raise exception 'One update every few seconds, please'; end if;
  elsif (select count(*) from hl_match_player where code = p_code) >= 8 then
    raise exception 'This match is full (8 players)';
  end if;
  begin
    insert into hl_match_player (code, device, nickname, input, card, done, updated_at)
    values (p_code, p_device, nick, p_input, p_card::smallint[], coalesce(p_done, false), now())
    on conflict (code, device) do update set nickname = excluded.nickname, input = excluded.input, card = excluded.card, done = excluded.done, updated_at = now();
  exception when unique_violation then
    raise exception 'Someone in this match already has that nickname';
  end;
end;
$$;

revoke all on function public.hl_match_create(text, text, text, int[], jsonb, text) from public;
revoke all on function public.hl_match_get(text) from public;
revoke all on function public.hl_match_play(text, text, text, text, int[], boolean) from public;
grant execute on function public.hl_match_create(text, text, text, int[], jsonb, text) to anon, authenticated;
grant execute on function public.hl_match_get(text) to anon, authenticated;
grant execute on function public.hl_match_play(text, text, text, text, int[], boolean) to anon, authenticated;
