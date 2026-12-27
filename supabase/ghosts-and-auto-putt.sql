-- Cozy Links: the leaderboard's note for automatic putting (and, later, the ghosts of the best rounds).
--
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Running it again is harmless.
-- It changes only the leaderboard (everything named hl_board); nothing else in the project is touched, and it
-- needs no sign-ins of any kind.
--
-- What it does: each round on the leaderboard can say that the game putted for the player ("auto putts"). Rounds
-- with automatic putting then go on the board for the way they were swung (stick or club and ball) with that note,
-- instead of with the keyboard rounds. Rounds already posted are not changed.

alter table public.hl_board add column if not exists auto_putt boolean not null default false;

-- posting a round: the same checks as before, and the note
drop function if exists public.hl_board_submit(text, text, text, text, int[], int[], int, text);
create or replace function public.hl_board_submit(
  p_course text, p_course_name text, p_nickname text, p_input text,
  p_card int[], p_pars int[], p_seconds int, p_device text, p_auto_putt boolean default false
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

  insert into hl_board (course, course_name, holes, nickname, input, strokes, par, card, pars, seconds, device, ip_hash, auto_putt)
  values (p_course, btrim(p_course_name), n, nick, p_input, v_strokes, v_par, p_card::smallint[], p_pars::smallint[], p_seconds, p_device, iph, coalesce(p_auto_putt, false))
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

revoke all on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean) from public;
revoke all on function public.hl_board_top(text, int, text, int) from public;
grant execute on function public.hl_board_submit(text, text, text, text, int[], int[], int, text, boolean) to anon, authenticated;
grant execute on function public.hl_board_top(text, int, text, int) to anon, authenticated;

-- ask the server to pick up the changed functions straight away
notify pgrst, 'reload schema';
