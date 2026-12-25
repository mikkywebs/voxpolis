-- 2027 Global Elections Tracker: date status, region, priority and country pages.
alter table public.elections
  add column if not exists date_status text not null default 'confirmed' check (date_status in ('confirmed','provisional','awaiting')),
  add column if not exists region text check (region in ('africa','europe','asia','americas','oceania')),
  add column if not exists priority smallint not null default 2 check (priority between 1 and 3),
  add column if not exists country_slug text;

-- One row per country that has (or may get) its own page: /elections/<slug>
create table if not exists public.election_countries (
  slug text primary key,
  name text not null,
  region text not null check (region in ('africa','europe','asia','americas','oceania')),
  section text not null default 'WORLD' check (section in ('NG','AFRICA','WORLD')),
  full_page boolean not null default false,      -- page is public only when true
  intro text,                                    -- editor's short overview
  commission_name text,
  commission_url text,
  documents jsonb not null default '[]'::jsonb,  -- [{label, url}] manifestos, timetables
  keywords text[] not null default '{}',         -- for matching Voxpolis stories
  updated_at timestamptz not null default now()
);

-- Opinion polls: shown only with pollster, dates, sample and method, and only after the editor publishes them
create table if not exists public.election_polls (
  id uuid primary key default gen_random_uuid(),
  country_slug text not null references public.election_countries(slug) on delete cascade,
  election_id uuid references public.elections(id) on delete set null,
  pollster text not null,
  fieldwork_end date not null,
  sample int,
  method text,
  results jsonb not null default '[]'::jsonb,    -- [{name, pct}]
  source_url text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['election_countries','election_polls'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
