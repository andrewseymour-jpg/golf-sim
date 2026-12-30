-- Cozy Links: the level beside each score on the course leaderboards.
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it again is harmless.
-- What it changes: the course leaderboard (hl_board) gets a "level" note on each new round: Beginner,
-- Intermediate, Advanced or Custom. Rounds already posted keep their scores and places and show no level.
-- Posting works the same as before, with the same checks and limits, and who can read or post is unchanged.
-- Nothing else in the project is touched: the monthly challenge, the practice games, ghosts and replays stay
-- as they are. The game keeps posting scores normally before and after this is run.

alter table public.hl_board add column if not exists kb_shots smallint not null default 0;
alter table public.hl_board add column if not exists taken_back smallint not null default 0;
alter table public.hl_board add column if not exists level text;

-- posting a round: the same checks as before, and the level (one version of the function only)
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int);
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false, p_shots jsonb default null,
  p_kb_shots int default 0, p_taken_back int default 0, p_level text default null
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
  if p_level is not null and p_level not in ('beginner', 'intermediate', 'advanced', 'custom') then raise exception 'Unknown level'; end if;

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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt, shots, kb_shots, taken_back, level)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false), p_shots, kb, p_taken_back, p_level)
  returning id into new_id;

  select 1 + count(*) into place from hl_board b
   where b.course = p_course and b.holes = n and (b.strokes - b.par) < (v_strokes - v_par);
  return place;
end;
$$;


-- the best rounds on one course, with the count and the level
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

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int, text) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean, jsonb, int, int, text) to anon, authenticated;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;
