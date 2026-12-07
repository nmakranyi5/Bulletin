import { supabase } from './supabase';

// Optional email verification (see supabase/migrations/20261215000000_email_verification.sql).
// What it earns: an "Email verified" badge and the full 10 interests at once.

export const MAX_INTERESTS_FULL = 10;
// Job seekers who have verified none of email, phone or a credential. Keeps throw-away bot
// accounts from spamming employers. (The database enforces the same number.)
export const MAX_INTERESTS_UNVERIFIED = 3;
export const EMAIL_CODE_LENGTH = 6;

type Verification = {
  is_recruiter?: boolean | null;
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
  // Has a credential (EPA 608, license...) that a reviewer approved and that hasn't expired.
  has_credential?: boolean | null;
} | null;

// How many interests this person may have waiting at once.
export function interestCap(me: Verification): number {
  if (!me) return MAX_INTERESTS_FULL;
  if (me.is_recruiter || me.email_verified_at || me.phone_verified_at || me.has_credential)
    return MAX_INTERESTS_FULL;
  return MAX_INTERESTS_UNVERIFIED;
}

// True when verifying would lift the cap (so it's worth nudging them).
export function canUnlockMore(me: Verification): boolean {
  return interestCap(me) < MAX_INTERESTS_FULL;
}

// Digits only, at most six (people paste "123 456" or "123-456").
export function cleanCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH);
}

export type CodeResult = 'ok' | 'wrong' | 'expired' | 'locked' | 'none';

// Asks for a code to be emailed. Returns an error message (or null when it was sent).
export async function requestEmailCode(): Promise<string | null> {
  const { error } = await supabase.rpc('request_email_code');
  return error ? error.message : null;
}

// Checks the code. Returns the result word, or { error } when the call itself failed.
export async function confirmEmailCode(code: string): Promise<CodeResult | { error: string }> {
  const { data, error } = await supabase.rpc('confirm_email_code', { p_code: cleanCode(code) });
  if (error) return { error: error.message };
  return (['ok', 'wrong', 'expired', 'locked', 'none'] as const).includes(data as CodeResult)
    ? (data as CodeResult)
    : { error: 'Unexpected answer' };
}

// Who among these people has a verified email. Asked separately from the cards so a database
// that hasn't had the migration yet just shows no email badges instead of failing the deck.
export async function fetchEmailVerified(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email_verified_at')
    .in('id', ids)
    .not('email_verified_at', 'is', null);
  if (error || !data) return {};
  const out: Record<string, string> = {};
  for (const row of data as any[]) out[row.id] = row.email_verified_at;
  return out;
}
