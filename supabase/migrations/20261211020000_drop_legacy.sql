-- Remove the old app's tables. The old code lives on the legacy branch only.
-- New sign-ups now get a learners row instead of a profiles row.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.learners (id, display_name)
  values (new.id, nullif(split_part(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), ' ', 1), ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop table if exists
  public.user_det_answers,
  public.det_exercises,
  public.det_question_types,
  public.user_words,
  public.words,
  public.user_grammar,
  public.grammar_items,
  public.grammar_topics,
  public.grammar_rules,
  public.user_stories,
  public.stories,
  public.friendships,
  public.challenges,
  public.direct_messages,
  public.author_pack_unlocks,
  public.author_pack_prefs,
  public.author_legacies,
  public.system_heartbeat,
  public.profiles
cascade;
