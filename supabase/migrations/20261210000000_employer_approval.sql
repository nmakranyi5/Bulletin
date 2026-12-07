-- Employer approval. A new employer account applies (account, business & license, insurance),
-- then waits for a person to approve it. Until it is approved the employer can't post jobs,
-- send interests or message anyone; the app shows them their application instead.
--
-- You approve in the Supabase dashboard (Table Editor > profiles > employer_status), or with SQL:
--   update public.profiles set employer_status = 'approved' where id = '...';
-- The `employer_review_queue` view (SQL editor) lists everyone waiting and what is missing.
-- To ask for more information or reject, write the note FIRST, then change the status:
--   update public.employer_applications set review_note = 'Please send the license number again.'
--    where user_id = '...';
--   update public.profiles set employer_status = 'needs_info' where id = '...';

-- 1. The status. Employers that already exist are approved (they were here before approval was
--    needed); this only runs the first time, so a rerun never re-approves a rejected employer.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles' and column_name = 'employer_status'
  ) then
    alter table public.profiles add column employer_status text not null default 'pending'
      check (employer_status in ('pending', 'approved', 'needs_info', 'rejected'));
    update public.profiles set employer_status = 'approved' where is_recruiter;
  end if;
end $$;

-- Nobody can change their own status from the app: only the dashboard / SQL editor can.
create or replace function public.protect_employer_status()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.employer_status := 'pending';
    else
      new.employer_status := old.employer_status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_employer_status on public.profiles;
create trigger profiles_protect_employer_status
  before insert or update on public.profiles
  for each row execute function public.protect_employer_status();

-- 2. The application. One row per employer; it fills in as they move through the screens.
create table if not exists public.employer_applications (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Where they are: account > business > insurance (then the pending screen).
  step text not null default 'account'
    check (step in ('account', 'business', 'insurance', 'pending')),
  phone text check (phone is null or char_length(phone) <= 20),
  trades text[] not null default '{}'
    check (trades <@ array['hvac', 'plumber', 'electrician']),
  license_number text check (license_number is null or char_length(license_number) <= 40),
  license_state text not null default 'CA' check (license_state ~ '^[A-Z]{2}$'),
  no_license boolean not null default false,
  no_license_note text check (no_license_note is null or char_length(no_license_note) <= 500),
  zip text check (zip is null or zip ~ '^[0-9]{5}$'),
  website text check (website is null or char_length(website) <= 200),
  insurance_paths text[] not null default '{}',
  insurance_expires date,
  insurance_later boolean not null default false,
  -- Reviewer only (SQL editor): approve without a certificate.
  insurance_waived boolean not null default false,
  terms_accepted_at timestamptz,
  terms_version text check (terms_version is null or char_length(terms_version) <= 20),
  sms_consent_at timestamptz,
  -- Copies kept so the alert emails and the review queue don't need a join.
  contact_name text,
  company_name text,
  email text,
  submitted_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 1000),
  decision text check (decision is null or decision in ('approved', 'needs_info', 'rejected')),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.employer_applications enable row level security;
drop policy if exists "employer applications: read own" on public.employer_applications;
create policy "employer applications: read own"
  on public.employer_applications for select to authenticated
  using (user_id = auth.uid());
-- (No insert/update policies: everything goes through the functions below.)

-- A record of what was agreed to and when. Never edited, only added to.
create table if not exists public.employer_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('terms', 'sms')),
  version text,
  accepted_at timestamptz not null default now()
);
alter table public.employer_consents enable row level security;
-- (No policies: only the functions below and you, in the dashboard, can see it.)

-- Is this person an employer who isn't approved (yet)?
create or replace function public.employer_blocked(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_recruiter and p.employer_status <> 'approved'
       from public.profiles p where p.id = p_user),
    false);
$$;

-- 3. Save progress. Called after every screen with only the fields on that screen.
create or replace function public.save_employer_application(p_step text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  prof record;
  d jsonb := coalesce(p_data, '{}'::jsonb);
  new_trades text[];
  new_paths text[];
  new_expires date;
  new_zip text;
  path text;
begin
  if uid is null or public.is_guest() then
    raise exception 'Sign in first';
  end if;
  select is_recruiter, employer_status into prof from public.profiles where id = uid;
  if not found or not prof.is_recruiter then
    raise exception 'This is for employer accounts';
  end if;
  if prof.employer_status = 'approved' then
    raise exception 'Your account is already approved';
  end if;
  if p_step not in ('account', 'business', 'insurance', 'pending') then
    raise exception 'Unknown step';
  end if;

  if d ? 'trades' then
    new_trades := array(select jsonb_array_elements_text(d -> 'trades'));
    if not (new_trades <@ array['hvac', 'plumber', 'electrician']) then
      raise exception 'Pick HVAC, plumbing or electrical';
    end if;
  end if;

  if d ? 'zip' then
    new_zip := nullif(btrim(d ->> 'zip'), '');
    if new_zip is not null and new_zip !~ '^[0-9]{5}$' then
      raise exception 'Enter a 5-digit zip code';
    end if;
  end if;

  if d ? 'insurance_expires' then
    new_expires := nullif(btrim(d ->> 'insurance_expires'), '')::date;
    if new_expires is not null and new_expires <= current_date then
      raise exception 'That certificate has expired. Send a current one.';
    end if;
  end if;

  if d ? 'insurance_paths' then
    new_paths := array(select jsonb_array_elements_text(d -> 'insurance_paths'));
    if coalesce(array_length(new_paths, 1), 0) > 4 then
      raise exception 'Attach at most 4 files';
    end if;
    foreach path in array new_paths loop
      if path not like uid::text || '/%' then
        raise exception 'Invalid file';
      end if;
    end loop;
  end if;

  insert into public.employer_applications (user_id) values (uid) on conflict do nothing;

  update public.employer_applications a set
    step = p_step,
    phone = case when d ? 'phone' then nullif(btrim(d ->> 'phone'), '') else a.phone end,
    trades = coalesce(new_trades, a.trades),
    license_number = case when d ? 'license_number'
      then nullif(btrim(d ->> 'license_number'), '') else a.license_number end,
    license_state = case when d ? 'license_state'
      then upper(btrim(d ->> 'license_state')) else a.license_state end,
    no_license = case when d ? 'no_license' then (d ->> 'no_license')::boolean else a.no_license end,
    no_license_note = case when d ? 'no_license_note'
      then nullif(btrim(d ->> 'no_license_note'), '') else a.no_license_note end,
    zip = case when d ? 'zip' then new_zip else a.zip end,
    website = case when d ? 'website' then nullif(btrim(d ->> 'website'), '') else a.website end,
    insurance_paths = coalesce(new_paths, a.insurance_paths),
    insurance_expires = case when d ? 'insurance_expires' then new_expires else a.insurance_expires end,
    insurance_later = case when d ? 'insurance_later'
      then (d ->> 'insurance_later')::boolean else a.insurance_later end,
    updated_at = now()
  where a.user_id = uid;

  -- Name and company live on the profile (the onboarding screens after approval start from them).
  if d ? 'name' then
    update public.profiles set name = nullif(left(btrim(d ->> 'name'), 80), '') where id = uid;
  end if;
  if d ? 'company_name' then
    update public.profiles set company_name = nullif(left(btrim(d ->> 'company_name'), 120), '')
     where id = uid;
  end if;

  -- Agreements are logged each time they are given.
  if coalesce((d ->> 'accept_terms')::boolean, false) then
    update public.employer_applications
       set terms_accepted_at = now(), terms_version = left(d ->> 'terms_version', 20)
     where user_id = uid;
    insert into public.employer_consents (user_id, kind, version)
    values (uid, 'terms', left(d ->> 'terms_version', 20));
  end if;
  if coalesce((d ->> 'sms_consent')::boolean, false) then
    update public.employer_applications set sms_consent_at = now() where user_id = uid;
    insert into public.employer_consents (user_id, kind, version)
    values (uid, 'sms', left(d ->> 'terms_version', 20));
  end if;

  update public.employer_applications a set
    contact_name = p.name,
    company_name = p.company_name,
    email = u.email
  from public.profiles p, auth.users u
  where a.user_id = uid and p.id = uid and u.id = uid;
end;
$$;

-- 4. Send it in. Insurance may still be missing (approval waits for it); everything else has to
--    be there. Also used to resubmit after "needs info" or a rejection.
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
  select is_recruiter, employer_status, name, company_name, phone_verified_at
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
  if a.terms_accepted_at is null or a.sms_consent_at is null then
    raise exception 'Agree to the Terms and Privacy Policy to continue';
  end if;
  if prof.phone_verified_at is null then
    raise exception 'Verify your mobile number with the text code';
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

-- 5. What happens when you change the status.
create or replace function public.employer_status_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  app public.employer_applications;
begin
  if new.employer_status is not distinct from old.employer_status then
    return new;
  end if;

  if new.is_recruiter and new.employer_status = 'approved' then
    select * into app from public.employer_applications where user_id = new.id;
    -- (Employers from before approval existed have no application and are let through.)
    if found then
      if app.submitted_at is null then
        raise exception 'This employer has not submitted their application yet';
      end if;
      if not app.insurance_waived and (
           coalesce(array_length(app.insurance_paths, 1), 0) = 0
           or app.insurance_expires is null or app.insurance_expires <= current_date) then
        raise exception 'Insurance certificate is missing or expired. Approval waits until it is in (or set insurance_waived = true on employer_applications to approve anyway).';
      end if;
    end if;
  end if;

  -- Their decision (the email alert and the app read these).
  if new.employer_status in ('approved', 'needs_info', 'rejected') then
    update public.employer_applications
       set decision = new.employer_status, decided_at = now(), updated_at = now()
     where user_id = new.id;
  end if;

  -- No longer approved: their jobs come down.
  if old.employer_status = 'approved' and new.employer_status <> 'approved' then
    update public.positions set active = false where recruiter_id = new.id and active;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_employer_status_changed on public.profiles;
create trigger profiles_employer_status_changed
  before update of employer_status on public.profiles
  for each row execute function public.employer_status_changed();

-- 6. Not approved: no posting jobs, no interests, no messages. (People using the dashboard or
--    the service role have no auth.uid() and are never blocked.)
create or replace function public.require_approved_employer()
returns trigger
language plpgsql
as $$
declare
  msg constant text := 'Your employer account is waiting for approval.';
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_table_name = 'positions' then
    if (tg_op = 'INSERT' or new.active) and public.employer_blocked(new.recruiter_id) then
      raise exception '%', msg;
    end if;
  elsif tg_table_name = 'messages' then
    if public.employer_blocked(new.sender_id) then
      raise exception '%', msg;
    end if;
  elsif tg_table_name = 'interests' then
    if tg_op = 'INSERT' then
      if public.employer_blocked(new.from_user) or public.employer_blocked(new.to_user) then
        raise exception '%', msg;
      end if;
    elsif public.employer_blocked(auth.uid()) then
      raise exception '%', msg;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists positions_require_approved_employer on public.positions;
create trigger positions_require_approved_employer
  before insert or update on public.positions
  for each row execute function public.require_approved_employer();

drop trigger if exists messages_require_approved_employer on public.messages;
create trigger messages_require_approved_employer
  before insert on public.messages
  for each row execute function public.require_approved_employer();

drop trigger if exists interests_require_approved_employer on public.interests;
create trigger interests_require_approved_employer
  before insert or update on public.interests
  for each row execute function public.require_approved_employer();

-- 7. Your review list (SQL editor): who is waiting, what they sent and what is missing.
create or replace view public.employer_review_queue as
  select
    a.user_id,
    p.employer_status as status,
    a.submitted_at,
    p.name,
    p.company_name,
    a.email,
    a.phone,
    (p.phone_verified_at is not null) as phone_verified,
    a.trades,
    case when a.no_license then 'NO LICENSE: ' || coalesce(a.no_license_note, '')
         else a.license_state || ' ' || coalesce(a.license_number, '') end as license,
    a.zip,
    a.website,
    a.insurance_paths,
    a.insurance_expires,
    a.insurance_waived,
    array_remove(array[
      case when a.submitted_at is null then 'not submitted' end,
      case when coalesce(array_length(a.insurance_paths, 1), 0) = 0 and not a.insurance_waived
           then 'insurance certificate' end,
      case when a.insurance_expires is not null and a.insurance_expires <= current_date
           then 'insurance expired' end,
      case when a.no_license then 'license (manual review)' end
    ], null) as missing,
    a.review_note
  from public.employer_applications a
  join public.profiles p on p.id = a.user_id
  where p.employer_status <> 'approved'
  order by a.submitted_at asc nulls last;

-- The view reads other people's email and phone: nobody signed in through the app may see it.
revoke all on public.employer_review_queue from public, anon, authenticated;
revoke all on public.employer_consents from anon, authenticated;
