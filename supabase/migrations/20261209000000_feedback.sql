-- In-app feedback (Profile > Settings > Send feedback). Stored here and emailed to you by the
-- notify-report Edge Function (add a second Database Webhook on this table, Insert only).
-- Read them in Table Editor > feedback, or newest first with:
--   select created_at, kind, user_name, user_username, role, email, message
--     from public.feedback order by created_at desc;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  -- Deleting an account deletes its feedback too.
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null,
  message text not null,
  user_name text,
  user_username text,
  role text,
  -- Only filled in when the person ticks "you can email me back".
  email text,
  created_at timestamptz not null default now(),
  constraint feedback_kind_valid check (kind in ('idea', 'problem', 'other')),
  constraint feedback_message_length check (char_length(message) between 1 and 2000)
);
create index if not exists feedback_created_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;
drop policy if exists "feedback: reviewers read" on public.feedback;
create policy "feedback: reviewers read" on public.feedback
  for select to authenticated using (public.is_reviewer());

create or replace function public.send_feedback(
  p_kind text,
  p_message text,
  p_contact_ok boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  msg text := btrim(coalesce(p_message, ''));
  who record;
begin
  if me is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;
  if p_kind is null or p_kind not in ('idea', 'problem', 'other') then
    raise exception 'Please choose a type';
  end if;
  if char_length(msg) = 0 then
    raise exception 'Please write a message';
  end if;
  if char_length(msg) > 2000 then
    raise exception 'Please keep it under 2000 characters';
  end if;
  if (select count(*) from public.feedback f
       where f.user_id = me and f.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You''ve sent a lot of feedback today. Please try again tomorrow.';
  end if;

  select p.name, p.username, case when p.is_recruiter then 'employer' else 'job seeker' end as role
    into who from public.profiles p where p.id = me;

  insert into public.feedback (user_id, kind, message, user_name, user_username, role, email)
  values (
    me, p_kind, msg, who.name, who.username, who.role,
    case when p_contact_ok then (select u.email from auth.users u where u.id = me) else null end
  );
end;
$$;

revoke all on function public.send_feedback(text, text, boolean) from public, anon;
grant execute on function public.send_feedback(text, text, boolean) to authenticated;
