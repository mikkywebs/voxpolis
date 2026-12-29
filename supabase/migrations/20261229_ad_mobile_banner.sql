-- Header banners can carry a taller phone version (640 x 200, shown at 320 x 100).
alter table public.ad_campaigns add column if not exists mobile_image_url text;
