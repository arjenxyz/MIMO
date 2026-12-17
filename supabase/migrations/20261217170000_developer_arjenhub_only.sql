-- Developer powers only for a session that came through ArjenHub.
--
-- ArjenHub sign-in ends in a one-use email token (amr method "otp"); Google
-- sign-in is "oauth". A developer email signed in with Google is treated as an
-- ordinary learner, so the panel, maintenance bypass and admin functions all
-- need an ArjenHub sign-in.

create or replace function public.is_developer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.role() = 'service_role', false) or (
    auth.uid() is not null
    and exists (
      select 1 from public.developers d
      where d.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    and not exists (
      select 1 from jsonb_array_elements(
        case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end
      ) a
      where a ->> 'method' = 'oauth'
    )
  );
$$;
