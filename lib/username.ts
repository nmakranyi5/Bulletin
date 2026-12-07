import { supabase } from './supabase';

// Is this username already used by someone else? Capitals don't count (so "Sam" is taken when
// "sam" is), which also keeps signing in with a username unambiguous.
// Returns null when it can't be checked (offline...): the database still refuses a duplicate when
// the profile is saved, so a failed check never blocks anyone.
export async function isUsernameTaken(username: string, myId: string): Promise<boolean | null> {
  const value = username.trim();
  if (!value) return false;
  // "_" and "%" are wildcards in a LIKE pattern: escape them (and the backslash) so they only match themselves.
  // "*" is PostgREST's own wildcard, which can't be escaped, so a name with one is checked exactly.
  const exact = value.includes('*');
  const query = supabase.from('profiles').select('id').neq('id', myId).limit(1);
  const { data, error } = exact
    ? await query.eq('username', value)
    : await query.ilike(
        'username',
        value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
      );
  if (error) return null;
  return (data ?? []).length > 0;
}
