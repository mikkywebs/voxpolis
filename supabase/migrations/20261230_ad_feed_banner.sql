-- New ad space: lower banner under the news (homepage and Nigeria / Africa / World pages).
alter table public.ad_campaigns drop constraint ad_campaigns_placement_check;
alter table public.ad_campaigns add constraint ad_campaigns_placement_check
  check (placement = any (array['any','rail','grid_card','story_inline','story_end','header','feed_banner','home_side']));
