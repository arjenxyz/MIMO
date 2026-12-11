-- Academic Word List (Coxhead, 2000): 570 headwords in 10 sublists, most frequent first.
-- Source list: Victoria University of Wellington, free for teaching and research.
-- Only the headwords are stored here; every entry is written by the generation queue
-- and the packs fill up as words go live.

create table if not exists public.official_list_items (
  pack_id text not null references public.packs (id) on delete cascade,
  position integer not null,
  lemma text not null,
  primary key (pack_id, position)
);
create index if not exists official_list_items_lemma_idx on public.official_list_items (lemma);
alter table public.official_list_items enable row level security;
drop policy if exists "read official lists" on public.official_list_items;
create policy "read official lists" on public.official_list_items for select using (true);
grant select on public.official_list_items to anon, authenticated;

-- Rebuilds an official pack from its list: every live sense of every listed word,
-- in list order. The version goes up only when the content changes, so devices
-- know when to download it again.
create or replace function public.refresh_official_pack(p_pack text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_before text[];
  v_after text[];
begin
  select coalesce(array_agg(sense_id order by position), '{}') into v_before from pack_items where pack_id = p_pack;
  select coalesce(array_agg(s.id order by o.position, l.pos, s.position), '{}') into v_after
  from official_list_items o
  join lexemes l on l.lemma = o.lemma and l.status = 'live'
  join senses s on s.lexeme_id = l.id
  where o.pack_id = p_pack;
  if v_before is distinct from v_after then
    delete from pack_items where pack_id = p_pack;
    insert into pack_items (pack_id, position, sense_id, lemma)
    select p_pack, row_number() over (order by o.position, l.pos, s.position), s.id, o.lemma
    from official_list_items o
    join lexemes l on l.lemma = o.lemma and l.status = 'live'
    join senses s on s.lexeme_id = l.id
    where o.pack_id = p_pack;
    update packs set version = version + 1, updated_at = now() where id = p_pack;
  end if;
  return coalesce(array_length(v_after, 1), 0);
end $$;

-- Called by the generation worker after a word goes live, and by hand after a review.
create or replace function public.refresh_packs_for(p_lemma text)
returns void language sql security definer set search_path = public as $$
  select public.refresh_official_pack(pack_id) from (
    select distinct pack_id from official_list_items where lemma = lower(p_lemma)
  ) x;
$$;
revoke all on function public.refresh_official_pack(text) from public, anon, authenticated;
revoke all on function public.refresh_packs_for(text) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.refresh_official_pack(text) to service_role;
    grant execute on function public.refresh_packs_for(text) to service_role;
    grant execute on function public.claim_gen_jobs(integer) to service_role;
  end if;
end $$;

insert into public.packs (id, kind, name, description, color, visibility) values
  ('awl-1', 'official', 'AWL · Alt liste 1', 'Akademik metinlerde en sık geçen kelimeler. 60 kelime.', '#2b44d6', 'public'),
  ('awl-2', 'official', 'AWL · Alt liste 2', 'Akademik Kelime Listesi, 2. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-3', 'official', 'AWL · Alt liste 3', 'Akademik Kelime Listesi, 3. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-4', 'official', 'AWL · Alt liste 4', 'Akademik Kelime Listesi, 4. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-5', 'official', 'AWL · Alt liste 5', 'Akademik Kelime Listesi, 5. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-6', 'official', 'AWL · Alt liste 6', 'Akademik Kelime Listesi, 6. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-7', 'official', 'AWL · Alt liste 7', 'Akademik Kelime Listesi, 7. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-8', 'official', 'AWL · Alt liste 8', 'Akademik Kelime Listesi, 8. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-9', 'official', 'AWL · Alt liste 9', 'Akademik Kelime Listesi, 9. alt liste. 60 kelime.', '#2b44d6', 'public'),
  ('awl-10', 'official', 'AWL · Alt liste 10', 'Akademik Kelime Listesi, 10. alt liste. 30 kelime.', '#2b44d6', 'public')
on conflict (id) do nothing;

insert into public.official_list_items (pack_id, position, lemma)
select 'awl-' || l.n, w.pos, w.lemma
from (values
  (1, 'analyse approach area assess assume authority available benefit concept consist constitute context contract create data define derive distribute economy environment establish estimate evident export factor finance formula function identify income indicate individual interpret involve issue labour legal legislate major method occur percent period policy principle proceed process require research respond role section sector significant similar source specific structure theory vary'),
  (2, 'achieve acquire administrate affect appropriate aspect assist category chapter commission community complex compute conclude conduct consequent construct consume credit culture design distinct element equate evaluate feature final focus impact injure institute invest item journal maintain normal obtain participate perceive positive potential previous primary purchase range region regulate relevant reside resource restrict secure seek select site strategy survey text tradition transfer'),
  (3, 'alternative circumstance comment compensate component consent considerable constant constrain contribute convene coordinate core corporate correspond criteria deduce demonstrate document dominate emphasis ensure exclude framework fund illustrate immigrate imply initial instance interact justify layer link locate maximise minor negate outcome partner philosophy physical proportion publish react register rely remove scheme sequence sex shift specify sufficient task technical technique technology valid volume'),
  (4, 'access adequate annual apparent approximate attitude attribute civil code commit communicate concentrate confer contrast cycle debate despite dimension domestic emerge error ethnic goal grant hence hypothesis implement implicate impose integrate internal investigate job label mechanism obvious occupy option output overall parallel parameter phase predict principal prior professional project promote regime resolve retain series statistic status stress subsequent sum summary undertake'),
  (5, 'academy adjust alter amend aware capacity challenge clause compound conflict consult contact decline discrete draft enable energy enforce entity equivalent evolve expand expose external facilitate fundamental generate generation image liberal licence logic margin medical mental modify monitor network notion objective orient perspective precise prime psychology pursue ratio reject revenue stable style substitute sustain symbol target transit trend version welfare whereas'),
  (6, 'abstract accurate acknowledge aggregate allocate assign attach author bond brief capable cite cooperate discriminate display diverse domain edit enhance estate exceed expert explicit federal fee flexible furthermore gender ignorant incentive incidence incorporate index inhibit initiate input instruct intelligence interval lecture migrate minimum ministry motive neutral nevertheless overseas precede presume rational recover reveal scope subsidy tape trace transform transport underlie utilise'),
  (7, 'adapt adult advocate aid channel chemical classic comprehensive comprise confirm contrary convert couple decade definite deny differentiate dispose dynamic eliminate empirical equip extract file finite foundation globe grade guarantee hierarchy identical ideology infer innovate insert intervene isolate media mode paradigm phenomenon priority prohibit publication quote release reverse simulate sole somewhat submit successor survive thesis topic transmit ultimate unique visible voluntary'),
  (8, 'abandon accompany accumulate ambiguous append appreciate arbitrary automate bias chart clarify commodity complement conform contemporary contradict crucial currency denote detect deviate displace drama eventual exhibit exploit fluctuate guideline highlight implicit induce inevitable infrastructure inspect intense manipulate minimise nuclear offset paragraph plus practitioner predominant prospect radical random reinforce restore revise schedule tense terminate theme thereby uniform vehicle via virtual visual widespread'),
  (9, 'accommodate analogy anticipate assure attain behalf bulk cease coherent coincide commence compatible concurrent confine controversy converse device devote diminish distort duration erode ethic format found inherent insight integral intermediate manual mature mediate medium military minimal mutual norm overlap passive portion preliminary protocol qualitative refine relax restrain revolution rigid route scenario sphere subordinate supplement suspend team temporary trigger unify violate vision'),
  (10, 'adjacent albeit assemble collapse colleague compile conceive convince depress encounter enormous forthcoming incline integrity intrinsic invoke levy likewise nonetheless notwithstanding odd ongoing panel persist pose reluctance so-called straightforward undergo whereby')
) as l(n, words)
cross join lateral unnest(string_to_array(l.words, ' ')) with ordinality as w(lemma, pos)
on conflict do nothing;

-- Queue every word once. Earlier sublists get higher priority; words that
-- are already in the dictionary are skipped by the worker.
insert into public.gen_jobs (kind, key, payload, requests)
select 'word', o.lemma, jsonb_build_object('lemma', o.lemma), 200 - 10 * substring(o.pack_id from 5)::int
from public.official_list_items o
where o.pack_id like 'awl-%'
on conflict (kind, key) do nothing;

-- Fill packs from anything already live.
select public.refresh_official_pack('awl-' || n) from generate_series(1, 10) n;
