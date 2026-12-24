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
