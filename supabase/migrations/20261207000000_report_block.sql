-- Report and block. Blocking is silent: the other person is never told, they just stop
-- appearing (and can't contact you). Reports go to the reviewers (profiles.is_reviewer) and are
-- read in the Supabase table editor (Table Editor > reports) or with the SELECT at the bottom.

-- ---------------------------------------------------------------------------------------
-- Blocks. Written only through block_user() / unblock_user(); a user can read only their own.
-- ---------------------------------------------------------------------------------------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;
drop policy if exists "blocks: see my own" on public.blocks;
create policy "blocks: see my own" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());

-- ---------------------------------------------------------------------------------------
-- Reports. Written only through report_user(); only reviewers can read or update them.
-- Names are copied in so a report stays useful if either account is later deleted.
-- ---------------------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  reported_id uuid references public.profiles(id) on delete set null,
  interest_id uuid references public.interests(id) on delete set null,
  reason text not null,
  details text,
  -- The last messages of the chat being reported (only when reported from inside a chat).
  context jsonb,
  reporter_name text,
  reported_name text,
  reported_username text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint reports_reason_valid check (reason in (
    'harassment', 'scam', 'fake', 'inappropriate', 'discrimination', 'spam', 'other'
  )),
  constraint reports_status_valid check (status in ('open', 'reviewing', 'actioned', 'dismissed')),
  constraint reports_details_length check (details is null or char_length(details) <= 1000)
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);
create index if not exists reports_reported_idx on public.reports (reported_id);

alter table public.reports enable row level security;
drop policy if exists "reports: reviewers read" on public.reports;
drop policy if exists "reports: reviewers update" on public.reports;
create policy "reports: reviewers read" on public.reports
  for select to authenticated using (public.is_reviewer());
create policy "reports: reviewers update" on public.reports
  for update to authenticated using (public.is_reviewer()) with check (public.is_reviewer());

-- ---------------------------------------------------------------------------------------
-- Who is blocked, in either direction. Discover and the lists use it to hide those people.
-- ---------------------------------------------------------------------------------------
create or replace function public.blocked_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select b.blocked_id from public.blocks b where b.blocker_id = auth.uid()
  union
  select b.blocker_id from public.blocks b where b.blocked_id = auth.uid();
$$;

create or replace function public.is_blocked_pair(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks x
     where (x.blocker_id = a and x.blocked_id = b)
        or (x.blocker_id = b and x.blocked_id = a)
  );
$$;

-- Nobody can send an interest across a block (the message is deliberately vague).
create or replace function public.check_interest_not_blocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_blocked_pair(new.from_user, new.to_user) then
    raise exception 'This person is not available';
  end if;
  return new;
end;
$$;

drop trigger if exists interests_check_blocked on public.interests;
create trigger interests_check_blocked
  before insert on public.interests
  for each row execute function public.check_interest_not_blocked();

-- ... and nothing more can be said in a chat once either side has blocked the other.
create or replace function public.check_message_not_blocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  a uuid;
  b uuid;
begin
  select i.from_user, i.to_user into a, b from public.interests i where i.id = new.interest_id;
  if a is not null and public.is_blocked_pair(a, b) then
    raise exception 'This chat is closed';
  end if;
  return new;
end;
$$;

drop trigger if exists messages_check_blocked on public.messages;
create trigger messages_check_blocked
  before insert on public.messages
  for each row execute function public.check_message_not_blocked();

-- ---------------------------------------------------------------------------------------
-- block_user: records the block, drops interests still waiting between the two (so nobody is
-- marked as "not replying" to someone they blocked), archives any open chat, and hides that
-- archive from the person who blocked.
-- ---------------------------------------------------------------------------------------
create or replace function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;
  if p_user is null or p_user = me then
    raise exception 'You can''t block yourself';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'This person is not available';
  end if;

  insert into public.blocks (blocker_id, blocked_id) values (me, p_user)
  on conflict do nothing;

  delete from public.interests i
   where i.status = 'pending'
     and ((i.from_user = me and i.to_user = p_user) or (i.from_user = p_user and i.to_user = me));

  update public.interests i
     set status = 'closed',
         closed_reason = 'other',
         closed_note = null,
         closed_at = now(),
         closed_by = me,
         from_chat_hidden = i.from_chat_hidden or i.from_user = me,
         to_chat_hidden = i.to_chat_hidden or i.to_user = me
   where i.status = 'accepted'
     and ((i.from_user = me and i.to_user = p_user) or (i.from_user = p_user and i.to_user = me));

  -- Chats that were already archived: hide them from the blocker too.
  update public.interests i
     set from_chat_hidden = i.from_chat_hidden or i.from_user = me,
         to_chat_hidden = i.to_chat_hidden or i.to_user = me
   where i.status = 'closed'
     and ((i.from_user = me and i.to_user = p_user) or (i.from_user = p_user and i.to_user = me));
end;
$$;

create or replace function public.unblock_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = p_user;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- report_user: files a report (optionally from inside a chat, which attaches the recent
-- messages) and, if asked, blocks the person in the same step. At most 10 reports a day each.
-- ---------------------------------------------------------------------------------------
create or replace function public.report_user(
  p_user uuid,
  p_reason text,
  p_details text default null,
  p_interest uuid default null,
  p_block boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  ctx jsonb := null;
  my_name text;
  their_name text;
  their_username text;
begin
  if me is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;
  if p_user is null or p_user = me then
    raise exception 'You can''t report yourself';
  end if;
  select name, username into their_name, their_username from public.profiles where id = p_user;
  if not found then
    raise exception 'This person is not available';
  end if;
  if p_reason is null or p_reason not in (
    'harassment', 'scam', 'fake', 'inappropriate', 'discrimination', 'spam', 'other'
  ) then
    raise exception 'Please choose a reason';
  end if;
  if char_length(coalesce(p_details, '')) > 1000 then
    raise exception 'Please keep the details under 1000 characters';
  end if;
  if (select count(*) from public.reports r
       where r.reporter_id = me and r.created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You''ve sent a lot of reports today. Please try again tomorrow.';
  end if;

  -- Attach the chat only if it really is a chat between these two people.
  if p_interest is not null and exists (
    select 1 from public.interests i
     where i.id = p_interest
       and ((i.from_user = me and i.to_user = p_user) or (i.from_user = p_user and i.to_user = me))
  ) then
    select coalesce(jsonb_agg(m order by m.at), '[]'::jsonb) into ctx
      from (
        select x.created_at as at,
               case when x.sender_id = me then 'reporter' else 'reported' end as side,
               case when x.deleted_at is null then x.body else null end as body,
               (x.deleted_at is not null) as deleted
          from public.messages x
         where x.interest_id = p_interest
         order by x.created_at desc
         limit 30
      ) m;
  else
    p_interest := null;
  end if;

  select name into my_name from public.profiles where id = me;

  insert into public.reports (
    reporter_id, reported_id, interest_id, reason, details, context,
    reporter_name, reported_name, reported_username
  ) values (
    me, p_user, p_interest, p_reason, nullif(btrim(coalesce(p_details, '')), ''), ctx,
    my_name, their_name, their_username
  );

  if p_block then
    perform public.block_user(p_user);
  end if;
end;
$$;

revoke all on function public.blocked_ids() from public, anon;
revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
revoke all on function public.report_user(uuid, text, text, uuid, boolean) from public, anon;
revoke all on function public.is_blocked_pair(uuid, uuid) from public, anon, authenticated;
grant execute on function public.blocked_ids() to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.report_user(uuid, text, text, uuid, boolean) to authenticated;

-- To review reports (newest first), run this in the SQL editor:
--   select r.created_at, r.status, r.reason, r.reported_name, r.reported_username,
--          r.reporter_name, r.details, r.context
--     from public.reports r order by r.created_at desc;
-- Mark one handled:  update public.reports set status = 'actioned' where id = '...';
-- Remove someone for good: delete them under Authentication > Users.
