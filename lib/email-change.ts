// Changing the email address you sign in with: the small pure helpers (so the rules can be
// tested without the UI).

export function cleanEmail(input: string): string {
  return input.trim().toLowerCase();
}

// Deliberately simple: something@something.something with no spaces. The real check is the
// confirmation email (or Supabase refusing it).
export function isEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}

export function sameEmail(a: string | null | undefined, b: string | null | undefined): boolean {
  return cleanEmail(a ?? '') === cleanEmail(b ?? '');
}

export type EmailChangeProblem = 'taken' | 'invalid' | 'rateLimit' | 'other';

// Supabase error -> what to tell the person.
export function emailChangeProblem(error: { message?: string; code?: string }): EmailChangeProblem {
  const code = (error.code ?? '').toLowerCase();
  const message = (error.message ?? '').toLowerCase();
  if (
    code === 'email_exists' ||
    /already (been )?registered|already in use|already exists/.test(message)
  ) {
    return 'taken';
  }
  if (code === 'email_address_invalid' || code === 'validation_failed' || /invalid/.test(message)) {
    return 'invalid';
  }
  if (code.includes('rate_limit') || /rate limit|too many|seconds/.test(message))
    return 'rateLimit';
  return 'other';
}

// What happened after asking for the change: with email confirmation turned off Supabase swaps
// the address straight away; otherwise it keeps the old one until the new inbox confirms.
export function emailChangeOutcome(
  user: { email?: string | null; new_email?: string | null } | null | undefined,
  requested: string
): 'changed' | 'confirm' | 'unknown' {
  if (!user) return 'unknown';
  if (sameEmail(user.email, requested)) return 'changed';
  if (sameEmail(user.new_email, requested)) return 'confirm';
  return 'unknown';
}
