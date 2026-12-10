-- Run this script in your Supabase project's SQL Editor:
-- Dashboard -> SQL Editor -> New query -> Paste & Run

create table if not exists public.periods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  end_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.stat_events (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  period_id uuid not null references public.periods(id) on delete cascade,
  type text not null check (type in ('goal', 'assist')),
  created_at timestamptz not null default now()
);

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

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.periods(id) on delete cascade,
  player_name text not null,
  stat_type text not null check (stat_type in ('goal', 'assist', 'match')),
  action text not null check (action in ('added', 'removed', 'updated')),
  actor text not null default 'Admin',
  created_at timestamptz not null default now()
);

create index if not exists stat_events_period_type_idx
  on public.stat_events (period_id, type);

create index if not exists stat_events_player_idx
  on public.stat_events (player_id);

create index if not exists match_days_period_date_idx
  on public.match_days (period_id, match_date desc);

create index if not exists match_appearances_player_idx
  on public.match_appearances (player_id);

create index if not exists activity_logs_period_created_idx
  on public.activity_logs (period_id, created_at desc);

-- Enable Row Level Security (RLS)
alter table public.periods enable row level security;
alter table public.players enable row level security;
alter table public.stat_events enable row level security;
alter table public.match_days enable row level security;
alter table public.match_appearances enable row level security;
alter table public.activity_logs enable row level security;

-- Public read/write policies for friend-group tracker
create policy "Allow public read periods"
  on public.periods for select using (true);
create policy "Allow public insert periods"
  on public.periods for insert with check (true);
create policy "Allow public delete periods"
  on public.periods for delete using (true);

create policy "Allow public read players"
  on public.players for select using (true);
create policy "Allow public insert players"
  on public.players for insert with check (true);
create policy "Allow public delete players"
  on public.players for delete using (true);

create policy "Allow public read stat_events"
  on public.stat_events for select using (true);
create policy "Allow public insert stat_events"
  on public.stat_events for insert with check (true);
create policy "Allow public delete stat_events"
  on public.stat_events for delete using (true);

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

-- Activity logs are append-only (no update/delete policies) so history can't be wiped
create policy "Allow public read activity_logs"
  on public.activity_logs for select using (true);
create policy "Allow public insert activity_logs"
  on public.activity_logs for insert with check (true);

-- Seed a default active period if none exists
insert into public.periods (name, start_date, end_date)
select 'Current Season', current_date, null
where not exists (select 1 from public.periods);
