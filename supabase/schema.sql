-- SSN Campus World — Supabase Schema & Row-Level Security (RLS)
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> New query -> Run.
-- Safe for browser clients using ONLY the publishable key (never service_role!).

-- 1) Alumni Avenue Plaque Guestbook (all 32 batch plaques, 1996–2027)
create table if not exists public.plaque_memories (
  id uuid primary key default gen_random_uuid(),
  plaque_id text not null check (
    plaque_id ~ '^batch-(199[6-9]|20[01][0-9]|202[0-7])$'
  ),
  author_name text not null check (char_length(btrim(author_name)) between 2 and 40),
  batch_year integer not null check (batch_year between 1996 and 2030),
  department text not null check (
    department in (
      'CSE',
      'IT',
      'ECE',
      'EEE',
      'Mechanical',
      'Chemical',
      'Biomedical',
      'Civil',
      'Sciences',
      'Alumni'
    )
  ),
  message text not null check (char_length(btrim(message)) between 4 and 280),
  created_at timestamptz not null default now()
);

create index if not exists plaque_memories_plaque_created_idx
  on public.plaque_memories (plaque_id, created_at desc);

alter table public.plaque_memories enable row level security;

revoke all on table public.plaque_memories from anon, authenticated;
grant select, insert on table public.plaque_memories to anon, authenticated;

drop policy if exists "Public can read plaque memories" on public.plaque_memories;
create policy "Public can read plaque memories"
  on public.plaque_memories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can post plaque memories" on public.plaque_memories;
create policy "Public can post plaque memories"
  on public.plaque_memories
  for insert
  to anon, authenticated
  with check (
    plaque_id ~ '^batch-(199[6-9]|20[01][0-9]|202[0-7])$'
    and char_length(btrim(author_name)) between 2 and 40
    and batch_year between 1996 and 2030
    and char_length(btrim(message)) between 4 and 280
  );

-- 2) Campus Dash Leaderboard (756 m ring road lap times)
create table if not exists public.campus_dash_scores (
  id uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(btrim(player_name)) between 2 and 32),
  batch_year integer not null check (batch_year between 1996 and 2030),
  house text check (house is null or house in ('kaveri', 'vaigai', 'palar', 'bhavani')),
  -- 756 m loop at max 18 m/s boost takes ~42 s; >= 20 s rejects bogus zero-second posts
  time_seconds numeric(6, 2) not null check (time_seconds >= 20 and time_seconds <= 600),
  puffs integer not null default 0 check (puffs between 0 and 18),
  created_at timestamptz not null default now()
);

create index if not exists campus_dash_scores_rank_idx
  on public.campus_dash_scores (time_seconds asc, puffs desc, created_at asc);

alter table public.campus_dash_scores enable row level security;

revoke all on table public.campus_dash_scores from anon, authenticated;
grant select, insert on table public.campus_dash_scores to anon, authenticated;

drop policy if exists "Public can read campus dash scores" on public.campus_dash_scores;
create policy "Public can read campus dash scores"
  on public.campus_dash_scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can submit campus dash scores" on public.campus_dash_scores;
create policy "Public can submit campus dash scores"
  on public.campus_dash_scores
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(player_name)) between 2 and 32
    and batch_year between 1996 and 2030
    and (house is null or house in ('kaveri', 'vaigai', 'palar', 'bhavani'))
    and time_seconds >= 20
    and time_seconds <= 600
    and puffs between 0 and 18
  );

-- 3) Fast read-only leaderboard view (top 50, respects invoker RLS)
create or replace view public.campus_dash_leaderboard
  with (security_invoker = true) as
select
  id,
  player_name,
  batch_year,
  house,
  time_seconds,
  puffs,
  created_at
from public.campus_dash_scores
order by time_seconds asc, puffs desc, created_at asc
limit 50;

grant select on public.campus_dash_leaderboard to anon, authenticated;

-- Note: No UPDATE or DELETE policies exist for anon/authenticated,
-- so guestbook entries and leaderboard runs are append-only unless moderated in the Supabase Dashboard.
