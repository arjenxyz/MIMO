-- Graded reading passages (A1–B1, undated) can be read by everyone, even while Practice is closed.
-- The daily DET sets and everything else in det_items still follow the Practice lock.
drop policy if exists "graded passages are public" on public.det_items;
create policy "graded passages are public" on public.det_items for select to anon, authenticated
  using (status = 'live' and kind = 'read_complete' and set_date is null and cefr in ('A1', 'A2', 'B1'));
