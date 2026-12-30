-- Migration: Expand Alumni Avenue plaque_memories CHECK constraint & RLS policy to all batches (1996–2027)
-- Paste into Supabase Dashboard -> SQL Editor -> Run (safe to re-run).

alter table public.plaque_memories
  drop constraint if exists plaque_memories_plaque_id_check;

alter table public.plaque_memories
  add constraint plaque_memories_plaque_id_check
  check (plaque_id ~ '^batch-(199[6-9]|20[01][0-9]|202[0-7])$');

drop policy if exists "Public can post plaque memories" on public.plaque_memories;
create policy "Public can post plaque memories"
  on public.plaque_memories
  for insert
  to anon, authenticated
  with check (
    plaque_id ~ '^batch-(199[6-9]|20[01][0-9]|202[0-7])$'
    and char_length(btrim(author_name)) between 2 and 40
    and batch_year between 1996 and 2030
    and char_length(btrim(message)) between 4 and 280
  );
