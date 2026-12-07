// Lets people sign in with their username as well as their email.
//
// Why a function and not just a lookup from the app: turning a username into an email address
// would hand every visitor a way to collect people's emails (usernames are public on the cards).
// This function does the lookup privately, signs in with the password, and returns only the
// session. The email never leaves the server. Wrong username and wrong password give the same
// answer, so it can't be used to check who has an account.
//
// Deploy it as an Edge Function named `login-username` (Edge Functions > Deploy a new function >
// Via Editor, or `supabase functions deploy login-username`). It needs no secrets of its own:
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Leave "Verify JWT" on (the app sends its normal anon key).
//
// With CAPTCHA switched on in Supabase (Authentication > Attack Protection) the app also sends a
// bot-check token, which is passed on to the sign-in below.

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });
}

// Letters, digits and ordinary punctuation. Anything that means something in a database filter
// (* % , ( ) \) is refused up front instead of escaped.
export function cleanUsername(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const value = input.trim().replace(/^@/, '');
  if (!value || value.length > 60) return null;
  if (/[*%,()\\\u0000-\u001f]/.test(value)) return null;
  return value;
}

// Looks the username up without caring about capitals ("Sam" and "sam" are the same person).
// More than one match (two usernames that differ only by capitals) is treated as no match: it
// is better to ask them to use their email than to guess whose account it is.
async function findUserId(
  base: string,
  serviceKey: string,
  username: string,
  doFetch: typeof fetch
): Promise<string | null> {
  const headers = { apikey: serviceKey, authorization: `Bearer ${serviceKey}` };
  const exact = await doFetch(
    `${base}/rest/v1/profiles?select=id&limit=2&username=eq.${encodeURIComponent(username)}`,
    { headers }
  );
  if (exact.ok) {
    const rows = (await exact.json()) as { id: string }[];
    if (rows.length === 1) return rows[0].id;
  }
  // "_" is a wildcard in a LIKE pattern: escape it so it only matches itself.
  const pattern = encodeURIComponent(username.replace(/_/g, '\\_'));
  const loose = await doFetch(
    `${base}/rest/v1/profiles?select=id&limit=2&username=ilike.${pattern}`,
    { headers }
  );
  if (!loose.ok) return null;
  const rows = (await loose.json()) as { id: string }[];
  return rows.length === 1 ? rows[0].id : null;
}

export async function handle(
  req: Request,
  env: (key: string) => string | undefined,
  doFetch: typeof fetch = fetch
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const base = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = env('SUPABASE_ANON_KEY');
  if (!base || !serviceKey || !anonKey) {
    console.error('login-username: SUPABASE_URL / keys are missing');
    return json({ error: 'Not configured' }, 500);
  }

  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid' }, 400);
  }
  const username = cleanUsername(body?.username);
  const password = typeof body?.password === 'string' ? body.password : '';
  // The bot-check token from the app (only present once CAPTCHA is switched on in Supabase).
  const captchaToken =
    typeof body?.captchaToken === 'string' && body.captchaToken.length <= 4096
      ? body.captchaToken
      : undefined;
  if (!username || !password || password.length > 200) return json({ error: 'invalid' }, 400);

  const id = await findUserId(base, serviceKey, username, doFetch);
  if (!id) return json({ error: 'invalid' }, 400);

  const who = await doFetch(`${base}/auth/v1/admin/users/${id}`, {
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
  });
  if (!who.ok) return json({ error: 'invalid' }, 400);
  const email = ((await who.json()) as { email?: string | null }).email;
  if (!email) return json({ error: 'invalid' }, 400);

  // Pass the visitor's address along so Supabase's per-address sign-in limits still apply to them
  // rather than to this function.
  const forwarded = req.headers.get('x-forwarded-for');
  const signIn = await doFetch(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'content-type': 'application/json',
      ...(forwarded ? { 'x-forwarded-for': forwarded } : {}),
    },
    // With CAPTCHA on, Supabase checks the token on this request just like on a normal sign-in.
    body: JSON.stringify({
      email,
      password,
      ...(captchaToken ? { gotrue_meta_security: { captcha_token: captchaToken } } : {}),
    }),
  });
  if (signIn.status === 429) return json({ error: 'rate_limited' }, 429);
  if (!signIn.ok) {
    // Tell "the bot check failed" apart from "wrong password" so the app can say which.
    const failure = (await signIn.json().catch(() => null)) as Record<string, unknown> | null;
    const text = `${failure?.error_code ?? ''} ${failure?.msg ?? ''} ${failure?.message ?? ''}`;
    if (/captcha/i.test(text)) return json({ error: 'captcha' }, 403);
    return json({ error: 'invalid' }, 400);
  }

  const session = (await signIn.json()) as Record<string, unknown>;
  return json({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
}

// Only starts the server inside Supabase (Deno); lets the file be imported by a test.
const D = (globalThis as any).Deno;
if (D?.serve) D.serve((req: Request) => handle(req, (k) => D.env.get(k)));
