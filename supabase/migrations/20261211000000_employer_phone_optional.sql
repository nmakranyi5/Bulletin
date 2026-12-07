-- The mobile number and its text code are optional for employer applications: a verified number
-- still earns the "Phone verified" badge, but an application can be sent without one. (Agreeing
-- to the Terms and Privacy Policy is still required; agreeing to account texts is logged when
-- someone asks for a code.)
create or replace function public.submit_employer_application()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof record;
  a public.employer_applications;
begin
  if uid is null or public.is_guest() then
    raise exception 'Sign in first';
  end if;
  select is_recruiter, employer_status, name, company_name
    into prof from public.profiles where id = uid;
  if not found or not prof.is_recruiter then
    raise exception 'This is for employer accounts';
  end if;
  if prof.employer_status = 'approved' then
    raise exception 'Your account is already approved';
  end if;

  select * into a from public.employer_applications where user_id = uid;
  if not found then
    raise exception 'Start with your name and company';
  end if;

  if coalesce(btrim(prof.name), '') = '' or coalesce(btrim(prof.company_name), '') = '' then
    raise exception 'Add your name and company name';
  end if;
  if a.terms_accepted_at is null then
    raise exception 'Agree to the Terms and Privacy Policy to continue';
  end if;
  if coalesce(array_length(a.trades, 1), 0) = 0 then
    raise exception 'Pick at least one trade';
  end if;
  if a.zip is null then
    raise exception 'Enter your zip code';
  end if;
  if a.no_license then
    if coalesce(btrim(a.no_license_note), '') = '' then
      raise exception 'Tell us a little about your business';
    end if;
  elsif coalesce(btrim(a.license_number), '') = '' then
    raise exception 'Enter your license number, or say you do not have one';
  end if;

  update public.employer_applications
     set submitted_at = now(), step = 'pending', review_note = null, decision = null,
         decided_at = null, updated_at = now(),
         contact_name = prof.name, company_name = prof.company_name,
         email = (select u.email from auth.users u where u.id = uid)
   where user_id = uid;

  -- Back in the queue. (Only the SQL editor / this function can change the status.)
  update public.profiles set employer_status = 'pending' where id = uid;
end;
$$;
