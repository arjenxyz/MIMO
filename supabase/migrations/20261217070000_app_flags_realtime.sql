-- Open pages listen for changes to app_flags (maintenance switch) over Realtime.
-- The table is already readable by anyone, so no extra data is exposed.
alter publication supabase_realtime add table public.app_flags;
