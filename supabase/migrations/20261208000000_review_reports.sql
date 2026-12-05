-- Reviewing reports in the app (Profile > Review reports, for accounts with is_reviewer = true).
-- To make an account a reviewer, run this once in the SQL editor:
--   update public.profiles set is_reviewer = true where username = 'admin';

-- Everything a reviewer needs on one row: both people, the reason, the chat that was attached,
-- and how many reports that person has had in total.
create or replace function public.list_reports(p_handled boolean default false)
returns table (
  id uuid,
  created_at timestamptz,
  status text,
  reason text,
  details text,
  context jsonb,
  reporter_name text,
  reporter_username text,
  reported_id uuid,
  reported_name text,
  reported_username text,
  reported_company text,
  reported_is_recruiter boolean,
  reported_hidden boolean,
  reports_against int
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only';
  end if;

  return query
  select r.id,
         r.created_at,
         r.status,
         r.reason,
         r.details,
         r.context,
         coalesce(rp.name, r.reporter_name),
         rp.username,
         r.reported_id,
         coalesce(dp.name, r.reported_name),
         coalesce(dp.username, r.reported_username),
         dp.company_name,
         coalesce(dp.is_recruiter, false),
         coalesce(dp.hidden_from_discover, false),
         (select count(*)::int from public.reports x
           where x.reported_id is not distinct from r.reported_id
             and r.reported_id is not null)
    from public.reports r
    left join public.profiles rp on rp.id = r.reporter_id
    left join public.profiles dp on dp.id = r.reported_id
   where (r.status = 'open') <> p_handled
   order by r.created_at desc
   limit 200;
end;
$$;

-- Marks a report handled or dismissed, or reopens it, and can hide the reported person from
-- everyone's Discover deck (p_hide true / false; null leaves it as it is). Hiding does not stop
-- them using the app or finishing chats they are already in: to remove someone completely,
-- delete them under Authentication > Users in Supabase.
create or replace function public.review_report(
  p_report uuid,
  p_status text,
  p_hide boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  who uuid;
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only';
  end if;
  if p_status not in ('open', 'actioned', 'dismissed') then
    raise exception 'Unknown status';
  end if;

  update public.reports set status = p_status where id = p_report returning reported_id into who;
  if not found then
    raise exception 'That report no longer exists';
  end if;

  if p_hide is not null and who is not null then
    update public.profiles set hidden_from_discover = p_hide where id = who;
  end if;
end;
$$;

revoke all on function public.list_reports(boolean) from public, anon;
revoke all on function public.review_report(uuid, text, boolean) from public, anon;
grant execute on function public.list_reports(boolean) to authenticated;
grant execute on function public.review_report(uuid, text, boolean) to authenticated;
