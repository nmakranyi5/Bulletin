-- Accounts that shouldn't appear in anyone's Discover deck (for example an admin account).
-- Set it yourself in the SQL editor:
--   update public.profiles set hidden_from_discover = true where username = 'someone';
-- A hidden account still uses the app normally, and can still chat with people it matches.
alter table public.profiles
  add column if not exists hidden_from_discover boolean not null default false;

-- The app can never change this flag: only the SQL editor / service role can.
create or replace function public.protect_hidden_flag()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.hidden_from_discover := false;
    else
      new.hidden_from_discover := old.hidden_from_discover;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_hidden on public.profiles;
create trigger profiles_protect_hidden
  before insert or update on public.profiles
  for each row execute function public.protect_hidden_flag();
