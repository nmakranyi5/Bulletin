-- Newer Supabase projects don't give the app access to new tables automatically. Be explicit
-- (row level security still limits who sees which rows):
--   * blocks: you can read the people you blocked (Settings > Blocked people). Changes go through
--     block_user() / unblock_user().
--   * reports: reviewers read and update them (the policies check is_reviewer()).
grant select on public.blocks to authenticated;
grant select, update on public.reports to authenticated;
revoke all on public.blocks from anon;
revoke all on public.reports from anon;

-- The verification screens read your own requests and badges (row level security limits them to
-- your rows; reviewers use the list/review functions, and every change goes through functions).
grant select on public.verification_requests to authenticated;
grant select on public.user_verifications to authenticated;
revoke all on public.verification_requests from anon;
revoke all on public.user_verifications from anon;
