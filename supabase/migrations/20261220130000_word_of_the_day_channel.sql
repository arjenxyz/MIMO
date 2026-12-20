-- A third channel for the MIMO bot's daily Oxford 3000 word. Only the allowed list grows.
alter table public.announcements drop constraint announcements_channel_check;
alter table public.announcements add constraint announcements_channel_check
  check (channel = any (array['announcements'::text, 'updates'::text, 'word-of-the-day'::text]));
