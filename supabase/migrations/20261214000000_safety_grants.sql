-- Newer Supabase projects don't give the app access to new tables automatically. Be explicit
-- (row level security still limits who sees which rows):
--   * blocks: you can read the people you blocked (Settings > Blocked people). Changes go through
--     block_user() / unblock_user().
--   * reports: reviewers read and update them (the policies check is_reviewer()).
grant select on public.blocks to authenticated;
grant select, update on public.reports to authenticated;
revoke all on public.blocks from anon;
revoke all on public.reports from anon;
