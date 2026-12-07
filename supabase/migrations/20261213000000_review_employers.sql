-- Reviewers (is_reviewer) can see employer applications that are waiting and decide them in the
-- app (Profile > Review verifications), instead of in the SQL editor.

create or replace function public.list_employer_applications()
returns table (
  user_id uuid,
  submitted_at timestamptz,
  name text,
  company_name text,
  email text,
  phone text,
  phone_verified boolean,
  trades text[],
  license_number text,
  license_state text,
  no_license boolean,
  no_license_note text,
  zip text,
  website text,
  insurance_paths text[],
  insurance_expires date,
  insurance_waived boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_reviewer() then
    raise exception 'Not allowed';
  end if;

  -- Only the ones waiting on you (not those you sent back or declined).
  return query
    select a.user_id, a.submitted_at, p.name, p.company_name, a.email, a.phone,
           (p.phone_verified_at is not null), a.trades, a.license_number, a.license_state,
           a.no_license, a.no_license_note, a.zip, a.website, a.insurance_paths,
           a.insurance_expires, a.insurance_waived
      from public.employer_applications a
      join public.profiles p on p.id = a.user_id
     where p.employer_status = 'pending' and a.submitted_at is not null
     order by a.submitted_at asc;
end;
$$;

-- Approve, ask for more information, or decline. The note is what the employer reads.
create or replace function public.decide_employer_application(
  p_user uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_reviewer() then
    raise exception 'Not allowed';
  end if;
  if p_user = auth.uid() then
    raise exception 'You can''t decide your own application';
  end if;
  if p_decision not in ('approved', 'needs_info', 'rejected') then
    raise exception 'Unknown decision';
  end if;
  if p_decision <> 'approved' and coalesce(btrim(p_note), '') = '' then
    raise exception 'Write a note so they know what to do';
  end if;
  if not exists (
    select 1 from public.employer_applications a
      join public.profiles p on p.id = a.user_id
     where a.user_id = p_user and p.employer_status = 'pending' and a.submitted_at is not null
  ) then
    raise exception 'That application is not waiting for review';
  end if;

  -- Note first, then the status (the email and the employer's screen read both).
  update public.employer_applications
     set review_note = case when p_decision = 'approved' then null else left(btrim(p_note), 1000) end,
         updated_at = now()
   where user_id = p_user;

  -- (Approving is refused here if the insurance certificate is missing or expired.)
  update public.profiles set employer_status = p_decision where id = p_user;
end;
$$;

revoke all on function public.list_employer_applications() from public, anon;
revoke all on function public.decide_employer_application(uuid, text, text) from public, anon;
grant execute on function public.list_employer_applications() to authenticated;
grant execute on function public.decide_employer_application(uuid, text, text) to authenticated;
