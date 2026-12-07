import { supabase } from '../../../lib/supabase';

// Report and block. The database does the real work (see 20261207000000_report_block.sql);
// these are thin wrappers that return an error message (or null when it worked).

export const REPORT_REASONS = [
  'harassment',
  'scam',
  'fake',
  'inappropriate',
  'discrimination',
  'spam',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type SafetyTarget = {
  userId: string;
  name: string;
  // The chat this was opened from, so the report can include its recent messages.
  interestId?: string | null;
};

export async function blockUser(userId: string): Promise<string | null> {
  const { error } = await supabase.rpc('block_user', { p_user: userId });
  return error ? error.message : null;
}

export async function unblockUser(userId: string): Promise<string | null> {
  const { error } = await supabase.rpc('unblock_user', { p_user: userId });
  return error ? error.message : null;
}

// Files the report and blocks the person in the same step.
export async function reportUser(
  target: SafetyTarget,
  reason: ReportReason,
  details: string | null
): Promise<string | null> {
  const { error } = await supabase.rpc('report_user', {
    p_user: target.userId,
    p_reason: reason,
    p_details: details,
    p_interest: target.interestId ?? null,
    p_block: true,
  });
  return error ? error.message : null;
}

// Everyone who is blocked either way round, to keep out of Discover. If it can't be read (for
// example the migration hasn't been run yet) there is simply nobody to hide.
export async function fetchBlockedIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc('blocked_ids');
  if (error || !Array.isArray(data)) return [];
  return data.map((row: any) => (typeof row === 'string' ? row : (row?.blocked_ids ?? row)));
}

export type BlockedPerson = {
  id: string;
  name: string | null;
  username: string | null;
  avatar_url: string | null;
  company_name: string | null;
};

// People you blocked (not the ones who blocked you: that stays private).
// Returns the list, or the error message when it can't be read.
export async function fetchBlockedPeople(): Promise<BlockedPerson[] | string> {
  const { data, error } = await supabase
    .from('blocks')
    .select('created_at, person:profiles!blocked_id(id, name, username, avatar_url, company_name)')
    .order('created_at', { ascending: false });
  if (error) return error.message;
  return (data ?? []).map((r: any) => r.person).filter(Boolean);
}
