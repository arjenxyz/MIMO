-- The members' voice rooms are gone. (The lofi lounge never used these.)
select cron.unschedule(jobname) from cron.job where jobname in ('mimo-voice-sweep', 'mimo-voice-sweep-log');
drop table if exists public.voice_signals, public.voice_messages, public.voice_pulse, public.voice_passes, public.voice_seen, public.voice_members, public.voice_rooms cascade;
do $$
declare f text;
begin
  for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname in (
    'voice_changed', 'voice_close', 'voice_code', 'voice_create', 'voice_enter', 'voice_hand_over', 'voice_in', 'voice_kick', 'voice_leave', 'voice_list',
    'voice_manage', 'voice_ping', 'voice_report', 'voice_say', 'voice_settings', 'voice_signal', 'voice_silence', 'voice_state', 'voice_sweep', 'voice_unsay')
  loop execute 'drop function ' || f; end loop;
end $$;
