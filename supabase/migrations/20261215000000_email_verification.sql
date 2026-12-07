-- Optional email verification. Anyone can sign up with any address (email confirmation is off so
-- sign-up stays quick), so we let people PROVE their address afterwards:
--   * they ask for a 6-digit code (request_email_code), it is emailed to them,
--   * they type it in (confirm_email_code), and their profile gets email_verified_at.
-- What it earns: an "Email verified" badge on their card, and the full 10 interests at once.
-- Job seekers who have verified none of email, phone or a credential (EPA 608 / license, approved
-- by a reviewer) can have 3 interests waiting at a time. That keeps throw-away bot accounts from spamming employers. Employers are approved
-- by hand (see employer approval), so they are not capped.
--
-- Sending the email: add a Database Webhook (Database > Webhooks) on table email_codes, event
-- Insert, to the notify-report Edge Function (see README "Email verification").

-- 1. The flag. Nobody can set it from the app; only confirm_email_code() below can.
alter table public.profiles add column if not exists email_verified_at timestamptz;

create or replace function public.protect_email_verified()
returns trigger
language plpgsql
as $$
begin
  if coalesce(current_setting('app.email_sync', true), '') <> 'on' then
    if tg_op = 'INSERT' then
      new.email_verified_at := null;
    else
      new.email_verified_at := old.email_verified_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_email_verified on public.profiles;
create trigger profiles_protect_email_verified
  before insert or update on public.profiles
  for each row execute function public.protect_email_verified();

-- 2. Codes waiting to be typed in. One per person, nothing reads them from the app: the code
-- leaves only by email.
create table if not exists public.email_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  code text not null check (code ~ '^[0-9]{6}$'),
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.email_codes enable row level security;
revoke all on public.email_codes from anon, authenticated;

-- Every request is logged so nobody can use us to flood an inbox (5 a day, 1 a minute).
create table if not exists public.email_code_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists email_code_log_user_idx on public.email_code_log (user_id, created_at desc);
alter table public.email_code_log enable row level security;
revoke all on public.email_code_log from anon, authenticated;

-- 3. Ask for a code. The code is never returned: it only goes to the address on the account.
create or replace function public.request_email_code()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  addr text;
  fresh text;
begin
  if me is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;

  select u.email into addr from auth.users u where u.id = me;
  if addr is null or btrim(addr) = '' then
    raise exception 'This account has no email address';
  end if;

  if exists (select 1 from public.profiles p where p.id = me and p.email_verified_at is not null) then
    raise exception 'Your email is already verified';
  end if;

  delete from public.email_code_log where created_at < now() - interval '1 day';

  if exists (
    select 1 from public.email_code_log l
     where l.user_id = me and l.created_at > now() - interval '60 seconds'
  ) then
    raise exception 'Please wait a minute before asking for another code';
  end if;

  if (select count(*) from public.email_code_log l where l.user_id = me) >= 5 then
    raise exception 'You''ve asked for a lot of codes today. Please try again tomorrow.';
  end if;

  -- Six digits from the database's strong random source.
  fresh := lpad(
    ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint) % 1000000)::text,
    6, '0'
  );

  -- Delete + insert (not update) so the webhook sees a fresh INSERT every time.
  delete from public.email_codes where user_id = me;
  insert into public.email_codes (user_id, email, code, expires_at)
  values (me, addr, fresh, now() + interval '15 minutes');
  insert into public.email_code_log (user_id) values (me);
end;
$$;

-- 4. Type the code in. Returns a word instead of raising, because a raised error would also
-- undo the "wrong try" count.
--   ok | wrong | expired | locked | none
create or replace function public.confirm_email_code(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  rec public.email_codes%rowtype;
  addr text;
begin
  if me is null or public.is_guest() then
    raise exception 'Create an account to do this';
  end if;

  select * into rec from public.email_codes where user_id = me for update;
  if not found then
    return 'none';
  end if;

  select u.email into addr from auth.users u where u.id = me;
  if addr is distinct from rec.email or rec.expires_at <= now() then
    delete from public.email_codes where user_id = me;
    return 'expired';
  end if;

  if rec.attempts >= 5 then
    delete from public.email_codes where user_id = me;
    return 'locked';
  end if;

  if btrim(coalesce(p_code, '')) <> rec.code then
    update public.email_codes set attempts = attempts + 1 where user_id = me;
    if rec.attempts + 1 >= 5 then
      delete from public.email_codes where user_id = me;
      return 'locked';
    end if;
    return 'wrong';
  end if;

  perform set_config('app.email_sync', 'on', true);
  update public.profiles set email_verified_at = now() where id = me;
  perform set_config('app.email_sync', 'off', true);
  delete from public.email_codes where user_id = me;
  return 'ok';
end;
$$;

revoke all on function public.request_email_code() from public, anon;
revoke all on function public.confirm_email_code(text) from public, anon;
grant execute on function public.request_email_code() to authenticated;
grant execute on function public.confirm_email_code(text) to authenticated;

-- 5. A new address has not been proven yet: changing the email clears the badge (and any code
-- that was sent to the old address).
create or replace function public.reset_email_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.email_sync', 'on', true);
  update public.profiles set email_verified_at = null where id = new.id;
  perform set_config('app.email_sync', 'off', true);
  delete from public.email_codes where user_id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (new.email is distinct from old.email)
  execute function public.reset_email_verified();

-- 6. The interest limit: 10 waiting at once, or 3 for job seekers who haven't verified an email
-- or a phone, or had a credential approved. (Same function as before, with the cap added.)
create or replace function public.check_new_interest()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cap int := 10;
begin
  if exists (
    select 1 from public.profiles p
     where p.id in (new.from_user, new.to_user)
       and not coalesce(p.onboarded, false)
  ) then
    raise exception 'That profile isn''t set up yet';
  end if;

  if new.position_id is not null and exists (
    select 1 from public.positions p
     where p.id = new.position_id
       and (not p.active or (p.close_at is not null and p.close_at <= now()))
  ) then
    raise exception 'This position is closed';
  end if;

  -- One sender at a time, so two simultaneous inserts can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtext('interest-limit:' || new.from_user::text));

  if exists (
    select 1 from public.profiles p
     where p.id = new.from_user
       and not coalesce(p.is_recruiter, false)
       and p.email_verified_at is null
       and p.phone_verified_at is null
       -- A credential someone reviewed by hand (EPA 608, license, insurance) counts too.
       and not exists (
         select 1 from public.user_verifications v
          where v.user_id = p.id and (v.expires_at is null or v.expires_at > now())
       )
  ) then
    cap := 3;
  end if;

  if (select count(*) from public.interests i
       where i.from_user = new.from_user and i.status = 'pending') >= cap then
    if cap < 10 then
      raise exception 'Verify your email to send more than 3 interests at once.';
    end if;
    raise exception 'You have reached your limit of 10 interests. Wait for replies or take one back.';
  end if;

  return new;
end;
$$;
