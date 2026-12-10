-- Run this in Supabase SQL Editor to add Match Days (Games Played)
-- to your existing database without losing any existing data.

create table if not exists public.match_days (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods(id) on delete cascade,
  match_date date not null,
  actor text not null default 'Admin',
  created_at timestamptz not null default now(),
  unique (period_id, match_date)
);

create table if not exists public.match_appearances (
  match_day_id uuid not null references public.match_days(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  primary key (match_day_id, player_id)
);

create index if not exists match_days_period_date_idx
  on public.match_days (period_id, match_date desc);

create index if not exists match_appearances_player_idx
  on public.match_appearances (player_id);

-- Allow activity_logs to also record match day updates
alter table public.activity_logs
  drop constraint if exists activity_logs_stat_type_check;
alter table public.activity_logs
  add constraint activity_logs_stat_type_check
  check (stat_type in ('goal', 'assist', 'match'));

alter table public.activity_logs
  drop constraint if exists activity_logs_action_check;
alter table public.activity_logs
  add constraint activity_logs_action_check
  check (action in ('added', 'removed', 'updated'));

-- Enable Row Level Security (RLS)
alter table public.match_days enable row level security;
alter table public.match_appearances enable row level security;

create policy "Allow public read match_days"
  on public.match_days for select using (true);
create policy "Allow public insert match_days"
  on public.match_days for insert with check (true);
create policy "Allow public update match_days"
  on public.match_days for update using (true) with check (true);
create policy "Allow public delete match_days"
  on public.match_days for delete using (true);

create policy "Allow public read match_appearances"
  on public.match_appearances for select using (true);
create policy "Allow public insert match_appearances"
  on public.match_appearances for insert with check (true);
create policy "Allow public delete match_appearances"
  on public.match_appearances for delete using (true);
