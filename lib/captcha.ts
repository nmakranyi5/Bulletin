// Bot protection: a Cloudflare Turnstile check on sign-up, sign-in, password reset and guest
// entry. Turnstile is usually invisible; it only shows a box when it can't tell a person from a
// script on its own.
//
// How the pieces fit:
//  - EXPO_PUBLIC_TURNSTILE_SITE_KEY is the (public) site key. Without it nothing here does
//    anything, so the app keeps working until CAPTCHA is switched on.
//  - Supabase (Authentication > Attack Protection) holds the secret key and rejects any sign-up,
//    sign-in, reset or guest request that arrives without a valid token.
//  - `getCaptchaToken()` is called right before such a request. A token works once, so each
//    request asks for its own. The <CaptchaHost /> mounted at the app root does the actual check.

export const TURNSTILE_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY || '';
export const captchaEnabled = TURNSTILE_SITE_KEY.length > 0;

// Gives up after this long (they get a normal error and can try again).
const TIMEOUT_MS = 90_000;

export type CaptchaRequest = { id: number };

// A small queue so two requests at once (e.g. a guest sign-in and a tap on Sign In) take turns.
export function createCaptchaBroker() {
  let items: { id: number; resolve: (token: string | undefined) => void; timer: any }[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  let snapshot: CaptchaRequest | null = null;

  const refresh = () => {
    const first = items[0];
    // Keep the same object while the front of the queue hasn't changed (needed by React).
    if (!first) snapshot = null;
    else if (!snapshot || snapshot.id !== first.id) snapshot = { id: first.id };
  };

  return {
    request(): Promise<string | undefined> {
      return new Promise((resolve) => {
        const id = nextId++;
        const timer = setTimeout(() => this.finish(id, undefined), TIMEOUT_MS);
        items = [...items, { id, resolve, timer }];
        refresh();
        emit();
      });
    },
    finish(id: number, token: string | undefined) {
      const hit = items.find((i) => i.id === id);
      if (!hit) return;
      clearTimeout(hit.timer);
      items = items.filter((i) => i.id !== id);
      refresh();
      emit();
      hit.resolve(token);
    },
    current: () => snapshot,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const captchaBroker = createCaptchaBroker();

// A fresh token for one request, or undefined when CAPTCHA isn't set up (or the check failed).
export function getCaptchaToken(): Promise<string | undefined> {
  if (!captchaEnabled) return Promise.resolve(undefined);
  return captchaBroker.request();
}

// Supabase's wording when the token is missing, expired or rejected.
export function isCaptchaError(message: string | undefined | null): boolean {
  return /captcha/i.test(message || '');
}
