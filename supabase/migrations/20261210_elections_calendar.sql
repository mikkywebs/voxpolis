-- Elections calendar (/elections), edited at /admin/elections.
create table if not exists public.elections (
  id uuid primary key default gen_random_uuid(),
  country text not null,
  section text not null default 'AFRICA' check (section in ('NG','AFRICA','WORLD')),
  election_type text not null,
  election_date date,
  date_note text,
  status text not null default 'upcoming' check (status in ('upcoming','held','postponed')),
  stakes text,
  result text,
  keywords text[] not null default '{}',
  source_name text,
  source_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists elections_date_idx on public.elections (election_date);
alter table public.elections enable row level security;
drop policy if exists "elections are public" on public.elections;
create policy "elections are public" on public.elections for select using (true);
