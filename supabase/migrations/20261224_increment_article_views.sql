-- Adds one view and returns the new total in a single step (no lost counts when many readers arrive at once).
-- Does not touch updated_at: a view is not an edit.
create or replace function public.increment_article_views(p_id uuid)
returns integer
language sql
as $$
  update public.articles set views_count = coalesce(views_count, 0) + 1 where id = p_id returning views_count;
$$;
revoke all on function public.increment_article_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_article_views(uuid) to service_role;
