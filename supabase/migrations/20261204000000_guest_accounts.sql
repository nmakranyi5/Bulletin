-- Guest mode: a visitor can try the app with an anonymous sign-in (turn on "Allow anonymous
-- sign-ins" under Authentication > Sign In / Providers in the Supabase dashboard). A guest can
-- look through Discover like any signed-in user, but can't change anything: no profile, no
-- interests, no messages, no uploads. Creating an account upgrades the same user in place.

-- Asks the database, not the access token: a guest who has just made an account keeps a token that
-- still says "anonymous" until it refreshes, and must not stay locked out until then.
create or replace function public.is_guest()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select u.is_anonymous from auth.users u where u.id = auth.uid()),
    (auth.jwt() ->> 'is_anonymous')::boolean,
    false
  );
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['profiles', 'positions', 'interests', 'messages']
  loop
    if to_regclass('public.' || tbl) is null then
      continue;
    end if;
    execute format('drop policy if exists "guests are read-only (insert)" on public.%I', tbl);
    execute format('drop policy if exists "guests are read-only (update)" on public.%I', tbl);
    execute format('drop policy if exists "guests are read-only (delete)" on public.%I', tbl);
    execute format(
      'create policy "guests are read-only (insert)" on public.%I as restrictive for insert to authenticated with check (not public.is_guest())',
      tbl);
    execute format(
      'create policy "guests are read-only (update)" on public.%I as restrictive for update to authenticated using (not public.is_guest()) with check (not public.is_guest())',
      tbl);
    execute format(
      'create policy "guests are read-only (delete)" on public.%I as restrictive for delete to authenticated using (not public.is_guest())',
      tbl);
  end loop;
end $$;

-- No uploads (photos, resumes, verification documents) from a guest.
drop policy if exists "guests are read-only (insert)" on storage.objects;
drop policy if exists "guests are read-only (update)" on storage.objects;
drop policy if exists "guests are read-only (delete)" on storage.objects;
create policy "guests are read-only (insert)" on storage.objects
  as restrictive for insert to authenticated with check (not public.is_guest());
create policy "guests are read-only (update)" on storage.objects
  as restrictive for update to authenticated
  using (not public.is_guest()) with check (not public.is_guest());
create policy "guests are read-only (delete)" on storage.objects
  as restrictive for delete to authenticated using (not public.is_guest());
