-- Admin overview (Profile > Admin overview, for accounts with is_reviewer = true): totals and a
-- searchable list of everyone on the app, with the information other people can already see on
-- their profile, the email address they signed up with, and simple activity counts. It never
-- returns phone numbers, uploaded documents or message text. Read-only.
-- To make an account a reviewer, run this once in the SQL editor:
--   update public.profiles set is_reviewer = true where username = 'admin';
-- Safe to run again.

-- 1. Totals for the top of the screen.
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  out jsonb;
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only';
  end if;

  select jsonb_build_object(
    'total', count(*),
    'seekers', count(*) filter (where not is_recruiter),
    'employers', count(*) filter (where is_recruiter),
    'employers_pending', count(*) filter (where is_recruiter and employer_status = 'pending'),
    'employers_approved', count(*) filter (where is_recruiter and employer_status = 'approved'),
    'not_finished', count(*) filter (where not coalesce(onboarded, false)),
    'email_verified', count(*) filter (where email_verified_at is not null),
    'hidden', count(*) filter (where hidden_from_discover),
    'new_7d', count(*) filter (where created_at > now() - interval '7 days'),
    'new_24h', count(*) filter (where created_at > now() - interval '24 hours')
  )
  into out
  from public.profiles;

  return out
    || jsonb_build_object(
      'interests', (select count(*) from public.interests),
      'matches', (select count(*) from public.interests where status = 'accepted'),
      'messages', (select count(*) from public.messages where deleted_at is null),
      'open_positions', (select count(*) from public.positions where active),
      'open_reports', (select count(*) from public.reports where status = 'open')
    );
end;
$$;

-- 2. The list. p_filter: all | seekers | employers | pending (employers waiting for approval) |
-- unfinished (sign-up not completed) | hidden | reported. p_search matches name, username,
-- company and email. total_count is the number of matches before paging.
-- The result gained an email column, which a plain "create or replace" cannot change.
drop function if exists public.admin_list_users(text, text, int, int);
create function public.admin_list_users(
  p_search text default null,
  p_filter text default 'all',
  p_limit int default 40,
  p_offset int default 0
)
returns table (
  id uuid,
  created_at timestamptz,
  name text,
  username text,
  email text,
  avatar_url text,
  is_recruiter boolean,
  onboarded boolean,
  company_name text,
  recruiter_title text,
  company_size text,
  work_types text[],
  licensed_insured boolean,
  trade_role text,
  professions text[],
  trade_licenses text[],
  epa_608_types text[],
  trade_start_year int,
  availability text,
  certifications text,
  description text,
  location text,
  zip_code text,
  employer_status text,
  email_verified boolean,
  phone_verified boolean,
  hidden_from_discover boolean,
  is_reviewer boolean,
  interests_sent int,
  interests_received int,
  matches int,
  messages_sent int,
  open_positions int,
  reports_against int,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  q text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only';
  end if;
  if p_filter not in ('all', 'seekers', 'employers', 'pending', 'unfinished', 'hidden', 'reported')
  then
    raise exception 'Unknown filter';
  end if;

  -- Every column is cast to the declared type, so a column that is varchar or smallint in an
  -- older database still matches.
  return query
  select p.id::uuid,
         p.created_at::timestamptz,
         p.name::text,
         p.username::text,
         u.email::text,
         p.avatar_url::text,
         coalesce(p.is_recruiter, false)::boolean,
         coalesce(p.onboarded, false)::boolean,
         p.company_name::text,
         p.recruiter_title::text,
         p.company_size::text,
         p.work_types::text[],
         p.licensed_insured::boolean,
         p.trade_role::text,
         p.professions::text[],
         p.trade_licenses::text[],
         p.epa_608_types::text[],
         p.trade_start_year::int,
         p.availability::text,
         p.certifications::text,
         p.description::text,
         p.location::text,
         p.zip_code::text,
         p.employer_status::text,
         (p.email_verified_at is not null)::boolean,
         (p.phone_verified_at is not null)::boolean,
         coalesce(p.hidden_from_discover, false)::boolean,
         coalesce(p.is_reviewer, false)::boolean,
         (select count(*)::int from public.interests i where i.from_user = p.id),
         (select count(*)::int from public.interests i where i.to_user = p.id),
         (select count(*)::int from public.interests i
           where i.status = 'accepted' and p.id in (i.from_user, i.to_user)),
         (select count(*)::int from public.messages m
           where m.sender_id = p.id and m.deleted_at is null),
         (select count(*)::int from public.positions po
           where po.recruiter_id = p.id and po.active),
         (select count(*)::int from public.reports r where r.reported_id = p.id),
         (count(*) over ())::bigint
    from public.profiles p
    left join auth.users u on u.id = p.id
   where (q is null
          or p.name ilike '%' || q || '%'
          or p.username ilike '%' || q || '%'
          or p.company_name ilike '%' || q || '%'
          or u.email ilike '%' || q || '%')
     and case p_filter
           when 'seekers' then not p.is_recruiter
           when 'employers' then p.is_recruiter
           when 'pending' then p.is_recruiter and p.employer_status = 'pending'
           when 'unfinished' then not coalesce(p.onboarded, false)
           when 'hidden' then p.hidden_from_discover
           when 'reported' then exists (select 1 from public.reports r where r.reported_id = p.id)
           else true
         end
   order by p.created_at desc nulls last, p.id
   limit least(greatest(coalesce(p_limit, 40), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_list_users(text, text, int, int) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_list_users(text, text, int, int) to authenticated;
