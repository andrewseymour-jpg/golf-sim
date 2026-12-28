-- Cozy Links: keyboard shots in camera rounds, noted on the leaderboard and in online matches.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Run it after ghosts-and-replays.sql (you
-- already have). Running it again is harmless. It changes only the leaderboard (hl_board) and, where online matches
-- are set up, the match cards (hl_match_player); nothing else in the project is touched.
--
-- What it does: a round played with the camera where Space was used for a few shots keeps its stick or club badge,
-- and its score gets an asterisk: "*keyboard used for 2 shots". The server checks the count is never more than the
-- round's strokes. Rounds already posted show no asterisk. Until this is run, the game posts rounds just as before.

alter table public.hl_board add column if not exists kb_shots smallint not null default 0;

-- posting a round: the same checks as before, and the keyboard count (one version of the function only)
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false, p_shots jsonb default null,
  p_kb_shots int default 0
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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt, shots, kb_shots)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false), p_shots, kb)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;


-- the best rounds on one course, with the count
drop function if exists public.hl_board_top(text, int, text, int);
create or replace function public.hl_board_top(p_course text, p_holes int, p_input text default null, p_limit int default 20)
returns table (place bigint, nickname text, input text, strokes smallint, to_par int, played date, auto_putt boolean, kb_shots smallint)
language sql stable security definer set search_path = public, pg_temp
as $$
  with best as (
    select distinct on (lower(b.nickname), b.input) b.nickname, b.input, b.strokes, (b.strokes - b.par)::int as tp, b.created_at, b.auto_putt, b.kb_shots
    from hl_board b
    where b.course = p_course and b.holes = p_holes and (p_input is null or b.input = p_input)
    order by lower(b.nickname), b.input, (b.strokes - b.par), b.kb_shots, b.created_at
  )
  select rank() over (order by tp), nickname, input, strokes, tp, created_at::date, auto_putt, kb_shots
  from best order by tp, kb_shots, created_at limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int) to anon, authenticated;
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

-- ask the server to pick up the changed functions straight away
notify pgrst, 'reload schema';
