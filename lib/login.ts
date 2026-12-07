import { supabase } from './supabase';

// Sign in with an email or a username. Emails go straight to Supabase; usernames go through the
// `login-username` Edge Function (it looks up the account privately, so nobody can use the app to
// find out someone's email address from their username).

export function looksLikeEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}

export type SignInProblem = 'invalid' | 'rateLimit' | 'unavailable' | { message: string };

// Returns null when signed in, otherwise what went wrong.
export async function signInWithIdentifier(
  identifier: string,
  password: string
): Promise<SignInProblem | null> {
  const value = identifier.trim();

  if (looksLikeEmail(value)) {
    const { error } = await supabase.auth.signInWithPassword({ email: value, password });
    return error ? { message: error.message } : null;
  }

  const { data, error } = await supabase.functions.invoke('login-username', {
    body: { username: value, password },
  });

  if (error) {
    const status = (error as any)?.context?.status;
    if (status === 400) return 'invalid';
    if (status === 429) return 'rateLimit';
    // Not deployed yet (404), network trouble, anything unexpected.
    return 'unavailable';
  }
  if (!data?.access_token || !data?.refresh_token) return 'invalid';

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  return sessionError ? { message: sessionError.message } : null;
}
