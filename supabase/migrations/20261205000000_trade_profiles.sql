-- Trade profiles for job seekers: which trades they work in (HVAC, plumbing, electrical), where
-- they are, how far they'll travel and the things shops screen for (construction background,
-- driving record, lifting, when they can start). Plus verification for electricians and plumbers.

alter table public.profiles
  add column if not exists professions text[] not null default '{}',
  add column if not exists zip_code text,
  add column if not exists travel_radius_miles integer,
  add column if not exists construction_experience boolean,
  add column if not exists clean_driving_record boolean,
  add column if not exists license_years integer,
  add column if not exists can_lift_50 boolean,
  add column if not exists availability text,
  add column if not exists trade_licenses text[] not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_professions_valid,
  drop constraint if exists profiles_zip_code_valid,
  drop constraint if exists profiles_travel_radius_valid,
  drop constraint if exists profiles_license_years_valid,
  drop constraint if exists profiles_availability_valid,
  drop constraint if exists profiles_trade_licenses_valid;

alter table public.profiles
  add constraint profiles_professions_valid
    check (professions <@ array['hvac', 'plumber', 'electrician']::text[]),
  add constraint profiles_zip_code_valid
    check (zip_code is null or zip_code ~ '^[0-9]{5}$'),
  add constraint profiles_travel_radius_valid
    check (travel_radius_miles is null or travel_radius_miles between 0 and 500),
  add constraint profiles_license_years_valid
    check (license_years is null or license_years between 0 and 80),
  add constraint profiles_availability_valid
    check (availability is null or availability in ('immediately', 'tomorrow', 'next_week', 'two_weeks', 'later')),
  add constraint profiles_trade_licenses_valid
    check (trade_licenses <@ array[
      'electrician_apprentice', 'electrician_journeyman', 'electrician_master',
      'plumber_apprentice', 'plumber_journeyman', 'plumber_master'
    ]::text[]);

-- Shops can look people up by trade.
create index if not exists profiles_professions_idx on public.profiles using gin (professions);

-- Electricians and plumbers can be verified too (the HVAC check is the EPA 608 card).
alter table public.verification_requests drop constraint if exists verification_requests_kind_check;
alter table public.verification_requests
  add constraint verification_requests_kind_check
  check (kind in ('epa_608', 'electrician_license', 'plumbing_license', 'contractor_license', 'insurance'));

alter table public.user_verifications drop constraint if exists user_verifications_kind_check;
alter table public.user_verifications
  add constraint user_verifications_kind_check
  check (kind in ('epa_608', 'electrician_license', 'plumbing_license', 'contractor_license', 'insurance'));

-- (Same as before, with the two new kinds allowed for job seekers.)
create or replace function public.submit_verification(
  p_kind text,
  p_license_number text default null,
  p_license_state text default null,
  p_paths text[] default '{}',
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  recruiter boolean;
  new_id uuid;
  path text;
begin
  select is_recruiter into recruiter from public.profiles where id = auth.uid();
  if recruiter is null then
    raise exception 'Finish setting up your profile first';
  end if;

  if p_kind in ('epa_608', 'electrician_license', 'plumbing_license') and recruiter then
    raise exception 'That verification is for job seekers';
  elsif p_kind in ('contractor_license', 'insurance') and not recruiter then
    raise exception 'That verification is for recruiters';
  elsif p_kind not in ('epa_608', 'electrician_license', 'plumbing_license', 'contractor_license', 'insurance') then
    raise exception 'Unknown verification type';
  end if;

  if array_length(p_paths, 1) > 4 then
    raise exception 'Attach at most 4 files';
  end if;
  foreach path in array coalesce(p_paths, '{}') loop
    if path not like auth.uid()::text || '/%' then
      raise exception 'Invalid file';
    end if;
  end loop;

  if p_kind in ('epa_608', 'electrician_license', 'plumbing_license', 'insurance') and coalesce(array_length(p_paths, 1), 0) = 0 then
    raise exception 'Attach a photo or PDF';
  end if;
  if p_kind = 'contractor_license' and (
       coalesce(btrim(p_license_number), '') = '' or p_license_state is null) then
    raise exception 'Enter your license number and state';
  end if;

  if exists (
    select 1 from public.user_verifications v
     where v.user_id = auth.uid() and v.kind = p_kind
       and (v.expires_at is null or v.expires_at > now())
  ) then
    raise exception 'You are already verified for this';
  end if;

  begin
    insert into public.verification_requests
      (user_id, kind, license_number, license_state, evidence_paths, note)
    values
      (auth.uid(), p_kind, nullif(btrim(coalesce(p_license_number, '')), ''),
       upper(btrim(p_license_state)), coalesce(p_paths, '{}'), nullif(btrim(coalesce(p_note, '')), ''))
    returning id into new_id;
  exception when unique_violation then
    raise exception 'You already have a request waiting for review';
  end;

  return new_id;
end;
$$;

create or replace function public.review_verification(
  p_request_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req public.verification_requests%rowtype;
begin
  if not public.is_reviewer() then
    raise exception 'Not allowed';
  end if;

  select * into req from public.verification_requests where id = p_request_id for update;
  if not found or req.status <> 'pending' then
    raise exception 'This request was already decided';
  end if;
  if req.user_id = auth.uid() then
    raise exception 'You can''t review your own request';
  end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then
    raise exception 'Give a reason so they can fix it';
  end if;

  update public.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewer_id = auth.uid(),
         reviewed_at = now(),
         reject_reason = case when p_approve then null else left(btrim(p_reason), 400) end
   where id = req.id;

  if p_approve then
    insert into public.user_verifications (user_id, kind, detail, verified_at, expires_at, request_id)
    values (
      req.user_id, req.kind,
      case when req.kind = 'contractor_license' then req.license_state end,
      now(),
      -- Licenses and insurance lapse; an EPA 608 certification doesn't.
      case when req.kind = 'epa_608' then null else now() + interval '1 year' end,
      req.id
    )
    on conflict (user_id, kind) do update
      set detail = excluded.detail, verified_at = excluded.verified_at,
          expires_at = excluded.expires_at, request_id = excluded.request_id;
  end if;
end;
$$;
