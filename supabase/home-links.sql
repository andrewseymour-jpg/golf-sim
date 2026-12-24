-- Home Links: cloud saves, round history and course records.
-- Safe to run beside the class games in the same project: every table, policy and function here starts
-- with hl_ and touches nothing else. Running it again is harmless.
-- The game works without any of this; it uses it when it's there.

-- 1. Your saved player: name, calibration, club distances and settings, one row per sign-in.
create table if not exists public.hl_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint hl_profiles_size check (pg_column_size(data) < 64000)
);

-- 2. Rounds you've finished: private to you.
create table if not exists public.hl_rounds (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  player text not null check (char_length(player) between 1 and 24),
  course text not null check (char_length(course) between 1 and 60),
  holes smallint not null check (holes between 1 and 18),
  strokes smallint not null check (strokes between 1 and 200),
  par smallint not null check (par between 1 and 100),
  format text not null default 'stroke' check (format in ('stroke', 'stableford', 'match', 'skins')),
  card jsonb not null default '[]'::jsonb check (pg_column_size(card) < 8000),
  played_at timestamptz not null default now()
);
create index if not exists hl_rounds_user on public.hl_rounds (user_id, played_at desc);

-- 3. Course records anyone can see: best rounds, longest drives, closest to the pin.
create table if not exists public.hl_records (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  player text not null check (char_length(player) between 1 and 24),
  course text not null check (char_length(course) between 1 and 60),
  kind text not null check (kind in ('round', 'drive', 'closest')),
  holes smallint not null default 18 check (holes between 1 and 18),
  value real not null check (value between 0 and 500),
  created_at timestamptz not null default now()
);
create index if not exists hl_records_board on public.hl_records (course, kind, holes, value);

-- Access rules. The game's key is public, so the rules do the protecting:
-- you can read and change only your own profile and rounds; records are readable by everyone,
-- and you can only add records as yourself (never edit or delete someone else's).
alter table public.hl_profiles enable row level security;
alter table public.hl_rounds enable row level security;
alter table public.hl_records enable row level security;

drop policy if exists hl_profiles_own on public.hl_profiles;
create policy hl_profiles_own on public.hl_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists hl_rounds_read_own on public.hl_rounds;
create policy hl_rounds_read_own on public.hl_rounds for select to authenticated using (user_id = auth.uid());
drop policy if exists hl_rounds_add_own on public.hl_rounds;
create policy hl_rounds_add_own on public.hl_rounds for insert to authenticated with check (user_id = auth.uid());
drop policy if exists hl_rounds_delete_own on public.hl_rounds;
create policy hl_rounds_delete_own on public.hl_rounds for delete to authenticated using (user_id = auth.uid());

drop policy if exists hl_records_read on public.hl_records;
create policy hl_records_read on public.hl_records for select to anon, authenticated using (true);
drop policy if exists hl_records_add_own on public.hl_records;
create policy hl_records_add_own on public.hl_records for insert to authenticated with check (user_id = auth.uid());
drop policy if exists hl_records_delete_own on public.hl_records;
create policy hl_records_delete_own on public.hl_records for delete to authenticated using (user_id = auth.uid());

-- No more than 30 records an hour from one sign-in, so a stuck loop can't flood the board.
create or replace function public.hl_records_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.hl_records where user_id = new.user_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many records, try later';
  end if;
  return new;
end $$;
drop trigger if exists hl_records_rate on public.hl_records;
create trigger hl_records_rate before insert on public.hl_records for each row execute function public.hl_records_rate();
revoke all on function public.hl_records_rate() from public, anon, authenticated;

grant select, insert, update, delete on public.hl_profiles to authenticated;
grant select, insert, delete on public.hl_rounds to authenticated;
grant select on public.hl_records to anon, authenticated;
grant insert, delete on public.hl_records to authenticated;

-- Check: this should list three tables, each with row level security on.
select relname as table_name, relrowsecurity as rls_on from pg_class where relname in ('hl_profiles', 'hl_rounds', 'hl_records') order by 1;
