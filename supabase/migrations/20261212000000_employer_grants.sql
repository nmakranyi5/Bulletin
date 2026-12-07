-- Newer Supabase projects don't give the app access to new tables automatically. Be explicit:
-- employers can read their own application (row level security limits it to their row); every
-- change goes through the save/submit functions.
grant select on public.employer_applications to authenticated;
grant execute on function public.save_employer_application(text, jsonb) to authenticated;
grant execute on function public.submit_employer_application() to authenticated;
grant execute on function public.employer_blocked(uuid) to authenticated;
revoke all on public.employer_applications from anon;
