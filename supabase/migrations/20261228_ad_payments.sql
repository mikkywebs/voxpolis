-- Online payment for ad bookings (Paystack). The price is always worked out on the server.
alter table public.ad_campaigns
  add column if not exists booking_ref text unique,
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','pending','paid','refunded')),
  add column if not exists payment_ref text unique,
  add column if not exists paid_at timestamptz;
create index if not exists ad_campaigns_payment_ref_idx on public.ad_campaigns (payment_ref);
