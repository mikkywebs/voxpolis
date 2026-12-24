-- When the editor last changed a story that was already published. Readers see "Updated" only from this.
-- Left empty for existing stories: their updated_at was also moved by views, so it cannot be trusted.
alter table public.articles add column if not exists edited_at timestamptz;
