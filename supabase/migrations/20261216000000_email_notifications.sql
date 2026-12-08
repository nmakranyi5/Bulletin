-- Email alerts. A verified-email member gets an email when:
--   * someone sends them an interest ("interest"),
--   * their interest is accepted ("match"),
--   * they get a new message ("message"; not while a chat is going back and forth),
--   * an interest sent to them is close to its reply deadline ("reminder", needs pg_cron).
-- Only people with a VERIFIED email get them (so nobody can aim alerts at someone else's address
-- by typing it at sign-up), and they can turn them off in Profile > Settings or from the link in
-- every email. The database decides who gets what and writes a row to notification_outbox; a
-- Database Webhook on that table runs the notify-user Edge Function, which writes and sends the
-- email. Emails never contain message text, only who and what kind.
-- Safe to run again.

-- 1. Preferences. email_notifications: opted in (default yes, but only verified emails count).
-- notify_lang: the language their emails are written in (the app keeps it in step with the app).
alter table public.profiles
  add column if not exists email_notifications boolean not null default true,
  add column if not exists notify_lang text not null default 'en';

do $$
begin
  alter table public.profiles
    add constraint profiles_notify_lang_check check (notify_lang in ('en', 'es'));
exception when duplicate_object then null;
end $$;

-- 2. The queue the webhook watches. Nothing reads it from the app.
create table if not exists public.notification_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('interest', 'match', 'message', 'reminder')),
  interest_id uuid references public.interests(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists notification_outbox_user_kind_idx
  on public.notification_outbox (user_id, kind, created_at desc);
create index if not exists notification_outbox_interest_idx
  on public.notification_outbox (interest_id, kind);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;

-- The notify-user Edge Function reads these with the service key. Newer Supabase projects don't
-- hand the service role access to new tables by default, so say so (RLS is bypassed by the role).
grant select on public.profiles, public.interests, public.positions to service_role;

-- 3. Who may be emailed: opted in, email verified, finished profile.
create or replace function public.can_email_user(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = p_user
       and p.email_notifications
       and p.email_verified_at is not null
       and coalesce(p.onboarded, false)
  );
$$;
revoke all on function public.can_email_user(uuid) from public, anon, authenticated;

-- 4. Someone sent you an interest. At most one such email an hour, however many arrive.
create or replace function public.queue_interest_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'pending'
     and new.to_user <> new.from_user
     and public.can_email_user(new.to_user)
     and not public.is_blocked_pair(new.from_user, new.to_user)
     and not exists (
       select 1 from public.notification_outbox o
        where o.user_id = new.to_user and o.kind = 'interest'
          and o.created_at > now() - interval '1 hour'
     )
  then
    insert into public.notification_outbox (user_id, kind, interest_id, actor_id)
    values (new.to_user, 'interest', new.id, new.from_user);
  end if;
  return new;
exception when others then
  -- An email problem must never stop someone sending an interest.
  return new;
end;
$$;
revoke all on function public.queue_interest_email() from public, anon, authenticated;

drop trigger if exists interests_queue_email on public.interests;
create trigger interests_queue_email
  after insert on public.interests
  for each row execute function public.queue_interest_email();

-- 5. Your interest was accepted: it's a match. Every one is worth an email.
create or replace function public.queue_match_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending' and new.status = 'accepted'
     and public.can_email_user(new.from_user)
     and not public.is_blocked_pair(new.from_user, new.to_user)
  then
    insert into public.notification_outbox (user_id, kind, interest_id, actor_id)
    values (new.from_user, 'match', new.id, new.to_user);
  end if;
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.queue_match_email() from public, anon, authenticated;

drop trigger if exists interests_queue_match_email on public.interests;
create trigger interests_queue_match_email
  after update of status on public.interests
  for each row execute function public.queue_match_email();

-- 6. A new message. One email per chat per half hour, and none while the other person is
-- clearly in the conversation (they wrote in this chat in the last 15 minutes).
create or replace function public.queue_message_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  i public.interests%rowtype;
  recipient uuid;
begin
  select * into i from public.interests where id = new.interest_id;
  if not found or i.status <> 'accepted' then
    return new;
  end if;
  recipient := case when new.sender_id = i.from_user then i.to_user else i.from_user end;
  if recipient = new.sender_id
     or not public.can_email_user(recipient)
     or public.is_blocked_pair(new.sender_id, recipient)
  then
    return new;
  end if;
  if exists (
       select 1 from public.notification_outbox o
        where o.user_id = recipient and o.kind = 'message' and o.interest_id = i.id
          and o.created_at > now() - interval '30 minutes'
     )
     or exists (
       select 1 from public.messages m
        where m.interest_id = i.id and m.sender_id = recipient
          and m.created_at > now() - interval '15 minutes'
     )
  then
    return new;
  end if;
  insert into public.notification_outbox (user_id, kind, interest_id, actor_id)
  values (recipient, 'message', i.id, new.sender_id);
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.queue_message_email() from public, anon, authenticated;

drop trigger if exists messages_queue_email on public.messages;
create trigger messages_queue_email
  after insert on public.messages
  for each row execute function public.queue_message_email();

-- 7. Reply reminders: an interest sent to you that is in the last quarter of its reply window
-- (2 hours for urgent postings, 1 day standard, 3 days flexible) and still unanswered. One
-- reminder per interest. Run every 15 minutes by pg_cron (scheduled below). Also tidies the
-- queue (rows older than 30 days).
create or replace function public.queue_reply_reminders()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  queued int;
begin
  delete from public.notification_outbox where created_at < now() - interval '30 days';

  insert into public.notification_outbox (user_id, kind, interest_id, actor_id)
  select i.to_user, 'reminder', i.id, i.from_user
    from public.interests i
    left join public.positions pos on pos.id = i.position_id
   where i.status = 'pending'
     and i.created_at > now() - interval '7 days'
     and now() >= i.created_at + public.response_window(pos.urgency) * 0.75
     and public.can_email_user(i.to_user)
     and not public.is_blocked_pair(i.from_user, i.to_user)
     and not exists (
       select 1 from public.notification_outbox o
        where o.kind = 'reminder' and o.interest_id = i.id
     );
  get diagnostics queued = row_count;
  return queued;
end;
$$;
revoke all on function public.queue_reply_reminders() from public, anon, authenticated;

-- Schedule it when pg_cron is available (Database > Extensions > pg_cron). If it isn't, nothing
-- else changes: the other emails work without it.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'bulletin-reply-reminders',
      '*/15 * * * *',
      'select public.queue_reply_reminders()'
    );
  else
    raise notice 'pg_cron is not available: reply reminder emails stay off (see README).';
  end if;
exception when others then
  raise notice 'Could not schedule reply reminders (%): see README.', sqlerrm;
end $$;
