// Employer approval: the status an employer account is in, the application they fill in, and the
// small pure helpers the screens use (so the rules can be tested without the UI).

import { PROFESSIONS, Profession } from './trades';

export const EMPLOYER_STATUSES = ['pending', 'approved', 'needs_info', 'rejected'] as const;
export type EmployerStatus = (typeof EMPLOYER_STATUSES)[number];

export function isEmployerStatus(value: unknown): value is EmployerStatus {
  return typeof value === 'string' && (EMPLOYER_STATUSES as readonly string[]).includes(value);
}

// What the database keeps for one application (`employer_applications`).
export type EmployerApplication = {
  user_id: string;
  step: 'account' | 'business' | 'insurance' | 'pending';
  phone: string | null;
  trades: string[];
  license_number: string | null;
  license_state: string;
  no_license: boolean;
  no_license_note: string | null;
  zip: string | null;
  website: string | null;
  insurance_paths: string[];
  insurance_expires: string | null; // YYYY-MM-DD
  insurance_later: boolean;
  insurance_waived: boolean;
  terms_accepted_at: string | null;
  sms_consent_at: string | null;
  submitted_at: string | null;
  review_note: string | null;
  decision: string | null;
};

export const MAX_INSURANCE_FILES = 4;

// ZIP codes: digits only, five of them.
export function cleanZip(input: string): string {
  return input.replace(/\D/g, '').slice(0, 5);
}

export function isZip(input: string): boolean {
  return /^\d{5}$/.test(input);
}

// "ruizhvac.com" -> "https://ruizhvac.com". Empty stays empty; null when it can't be a web address.
export function normalizeWebsite(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!/^https?:\/\//i.test(withScheme)) return null;
  try {
    const url = new URL(withScheme);
    if (!url.hostname.includes('.') || /\s/.test(trimmed)) return null;
    return withScheme.slice(0, 200);
  } catch {
    return null;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

// A certificate's expiration date as typed ("12/31/2027", "12-31-27" or "2027-12-31") ->
// "2027-12-31", or null when it isn't a real date.
export function parseExpiry(input: string): string | null {
  const text = input.trim();
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text);
    if (!match) return null;
    m = Number(match[1]);
    d = Number(match[2]);
    y = Number(match[3]);
    if (match[3].length === 2) y += 2000;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return `${y}-${pad(m)}-${pad(d)}`;
}

// "2027-12-31" -> "12/31/2027".
export function formatExpiry(iso: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return match ? `${match[2]}/${match[3]}/${match[1]}` : '';
}

// Is that date after today? (Today's own date counts as expired, like the database.)
export function isFutureDate(iso: string, now: Date = new Date()): boolean {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return iso > today;
}

export function cleanTrades(list: readonly unknown[] | null | undefined): Profession[] {
  return PROFESSIONS.filter((p) => (list ?? []).includes(p));
}

// The parts of an application the pending screen ticks off.
export type ChecklistKey = 'account' | 'business' | 'insurance';
export type ChecklistItem = { key: ChecklistKey; done: boolean };

export function hasInsurance(app: EmployerApplication | null, now: Date = new Date()): boolean {
  if (!app) return false;
  if (app.insurance_waived) return true;
  return (
    app.insurance_paths.length > 0 &&
    !!app.insurance_expires &&
    isFutureDate(app.insurance_expires, now)
  );
}

export function checklist(
  app: EmployerApplication | null,
  phoneVerified: boolean,
  hasNameAndCompany: boolean,
  now: Date = new Date()
): ChecklistItem[] {
  const business =
    !!app &&
    app.trades.length > 0 &&
    !!app.zip &&
    (app.no_license ? !!app.no_license_note?.trim() : !!app.license_number?.trim());
  return [
    {
      key: 'account',
      done:
        !!app &&
        !!app.terms_accepted_at &&
        !!app.sms_consent_at &&
        phoneVerified &&
        hasNameAndCompany,
    },
    { key: 'business', done: business },
    { key: 'insurance', done: hasInsurance(app, now) },
  ];
}

// Where to start when someone comes back: the first step that isn't finished.
export function firstOpenStep(items: ChecklistItem[]): ChecklistKey {
  return items.find((i) => !i.done)?.key ?? 'insurance';
}
