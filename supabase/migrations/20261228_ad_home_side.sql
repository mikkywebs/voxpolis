-- New ad space: homepage side banner beside the featured stories.
alter table public.ad_campaigns drop constraint ad_campaigns_placement_check;
alter table public.ad_campaigns add constraint ad_campaigns_placement_check
  check (placement = any (array['any','rail','grid_card','story_inline','story_end','header','home_side']));
