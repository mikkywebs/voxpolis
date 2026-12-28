-- "Design it for me" option on ad bookings.
alter table public.ad_campaigns
  add column if not exists needs_design boolean not null default false,
  add column if not exists design_brief text,
  add column if not exists design_files text[] not null default '{}';
