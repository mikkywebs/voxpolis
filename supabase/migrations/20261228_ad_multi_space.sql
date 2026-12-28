-- One order (booking_ref) can now cover several ad spaces: one row per space, paid together.
alter table public.ad_campaigns drop constraint if exists ad_campaigns_booking_ref_key;
alter table public.ad_campaigns drop constraint if exists ad_campaigns_payment_ref_key;
create index if not exists ad_campaigns_booking_ref_idx on public.ad_campaigns (booking_ref);
alter table public.ad_campaigns add column if not exists design_fee numeric not null default 0;
