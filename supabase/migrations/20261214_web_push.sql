-- Web push alerts (no outside service). app_secrets has no policies: server-only.
create table if not exists public.app_secrets (key text primary key, value text not null, created_at timestamptz not null default now());
alter table public.app_secrets enable row level security;
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  topics text[] not null default '{NG,AFRICA,WORLD}',
  sent_day date,
  sent_count smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create index if not exists push_subscriptions_topics_idx on public.push_subscriptions using gin (topics);
alter table public.articles add column if not exists pushed_at timestamptz, add column if not exists push_sent integer;
