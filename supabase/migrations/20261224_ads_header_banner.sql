-- Header banner ad space (below the site header on story, home and section pages).
alter table public.ad_campaigns drop constraint ad_campaigns_placement_check;
alter table public.ad_campaigns add constraint ad_campaigns_placement_check check (placement in ('any','rail','grid_card','story_inline','story_end','header'));
update public.ad_settings set settings = jsonb_set(settings, '{daily,header}', '5000'::jsonb, true) where id = 1 and not (settings->'daily' ? 'header');
