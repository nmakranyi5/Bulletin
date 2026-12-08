// Sends the alert emails: a new interest, a match, a new message, a reply that is due soon.
// The database decides who gets one and writes a row to notification_outbox; a Database Webhook
// on that table calls this function, which looks the people up, writes the email (in the
// recipient's language) and sends it through Resend. It also handles "unsubscribe".
//
// Setup (see "Email alerts" in the README):
//   1. Deploy as an Edge Function named `notify-user`, with "Verify JWT" turned OFF (the
//      unsubscribe link is opened by mail apps that have no login; the webhook is protected by
//      the secret below instead).
//   2. Database > Webhooks > Create: table notification_outbox, event Insert, type Supabase Edge
//      Function > notify-user, plus an HTTP header  x-webhook-secret: <your WEBHOOK_SECRET>.
//   3. It uses the same secrets as notify-report: RESEND_API_KEY, REPORT_FROM, WEBHOOK_SECRET and
//      (optional) APP_URL. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
//      UNSUBSCRIBE_SECRET is optional (defaults to WEBHOOK_SECRET): it signs the unsubscribe links.
//
// Emails say who and what kind, never the text of a message: open the app to read it.

type Lang = 'en' | 'es';
type Kind = 'interest' | 'match' | 'message' | 'reminder';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, authorization, apikey, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------- unsubscribe links ----------

const encoder = new TextEncoder();

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
  let bin = '';
  sig.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// "<user id>.<signature>": only we can make one, and it only ever means "stop emailing this person".
export async function makeUnsubscribeToken(userId: string, secret: string): Promise<string> {
  return `${userId}.${await hmac(secret, `unsubscribe:${userId}`)}`;
}

// The user id inside a valid token, otherwise null.
export async function readUnsubscribeToken(token: unknown, secret: string): Promise<string | null> {
  if (typeof token !== 'string') return null;
  const [id, sig, extra] = token.split('.');
  if (extra !== undefined || !id || !sig || !UUID.test(id)) return null;
  const want = await hmac(secret, `unsubscribe:${id}`);
  if (want.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? id : null;
}

// ---------- the emails ----------

export type NoticeContext = {
  // Who is being emailed.
  recipientIsRecruiter: boolean;
  // Who it is about: a person's name, or a company when they are an employer.
  actor: string;
  // The job posting involved, when there is one.
  job?: string | null;
};

type Copy = {
  subject: string;
  heading: string;
  body: string;
  button: string;
  why: string;
  off: string;
};

function copyFor(kind: Kind, lang: Lang, c: NoticeContext): Copy {
  const who = oneLine(c.actor || (lang === 'es' ? 'Alguien' : 'Someone'));
  const job = c.job ? oneLine(c.job) : '';
  if (lang === 'es') {
    const base = {
      button: 'Abrir bulletin.',
      why: 'Recibes este correo porque tienes activadas las alertas por correo en bulletin.',
      off: 'Desactivar las alertas por correo',
    };
    switch (kind) {
      case 'interest':
        return {
          ...base,
          subject: c.recipientIsRecruiter
            ? `${who} está interesado/a en ${job || 'tu empresa'}`
            : `${who} está interesado/a en ti`,
          heading: c.recipientIsRecruiter
            ? `${who} te envió un interés`
            : `${who} está interesado/a en ti`,
          body: `${who} envió un interés${job ? ` por "${job}"` : ''}. Abre bulletin. para ver el perfil y decidir. Responder a tiempo mantiene bien tu calificación de respuesta.`,
        };
      case 'match':
        return {
          ...base,
          subject: `Hay una coincidencia con ${who}`,
          heading: `¡Coincidencia con ${who}!`,
          body: `${who} aceptó tu interés${job ? ` por "${job}"` : ''}. Ya pueden escribirse. Abre bulletin. para saludar.`,
        };
      case 'message':
        return {
          ...base,
          subject: `${who} te envió un mensaje`,
          heading: `${who} te envió un mensaje`,
          body: `Abre bulletin. para leerlo y responder. No incluimos el mensaje en este correo por tu privacidad.`,
        };
      default:
        return {
          ...base,
          subject: `Una respuesta vence pronto: ${who}`,
          heading: `Una respuesta vence pronto`,
          body: `El interés de ${who}${job ? ` por "${job}"` : ''} sigue esperando tu respuesta y su plazo termina pronto. Responder a tiempo mantiene bien tu calificación.`,
        };
    }
  }
  const base = {
    button: 'Open bulletin.',
    why: 'You get this because email alerts are on for your bulletin. account.',
    off: 'Turn off email alerts',
  };
  switch (kind) {
    case 'interest':
      return {
        ...base,
        subject: c.recipientIsRecruiter
          ? `${who} is interested in ${job || 'your company'}`
          : `${who} is interested in you`,
        heading: c.recipientIsRecruiter
          ? `${who} sent you an interest`
          : `${who} is interested in you`,
        body: `${who} sent an interest${job ? ` for "${job}"` : ''}. Open bulletin. to look at the profile and decide. Replying on time keeps your reply rating strong.`,
      };
    case 'match':
      return {
        ...base,
        subject: `It's a match with ${who}`,
        heading: `It's a match with ${who}!`,
        body: `${who} accepted your interest${job ? ` for "${job}"` : ''}. You can message each other now. Open bulletin. to say hello.`,
      };
    case 'message':
      return {
        ...base,
        subject: `${who} sent you a message`,
        heading: `${who} sent you a message`,
        body: `Open bulletin. to read it and reply. We keep the message itself out of this email for your privacy.`,
      };
    default:
      return {
        ...base,
        subject: `A reply is due soon: ${who}`,
        heading: `A reply is due soon`,
        body: `${who}'s interest${job ? ` for "${job}"` : ''} is still waiting for your answer, and its reply time is almost up. Replying on time keeps your rating strong.`,
      };
  }
}

export function buildNotice(
  kind: Kind,
  lang: Lang,
  ctx: NoticeContext,
  links: { appUrl: string; unsubscribeUrl: string }
) {
  const c = copyFor(kind, lang, ctx);
  const text = [
    c.heading,
    '',
    c.body,
    '',
    `${c.button}: ${links.appUrl}`,
    '',
    `${c.why} ${c.off}: ${links.unsubscribeUrl}`,
  ].join('\n');
  const html =
    `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:8px 4px;color:#111">` +
    `<p style="font-size:22px;font-weight:800;margin:0 0 16px">bulletin.</p>` +
    `<h1 style="font-size:20px;margin:0 0 10px">${escapeHtml(c.heading)}</h1>` +
    `<p style="font-size:15px;line-height:22px;color:#333;margin:0 0 20px">${escapeHtml(c.body)}</p>` +
    `<p style="margin:0 0 28px"><a href="${escapeHtml(links.appUrl)}" style="background:#111;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;display:inline-block">${escapeHtml(c.button)}</a></p>` +
    `<p style="font-size:12px;line-height:18px;color:#777;margin:0">${escapeHtml(c.why)} <a href="${escapeHtml(links.unsubscribeUrl)}" style="color:#777">${escapeHtml(c.off)}</a></p>` +
    `</div>`;
  return { subject: c.subject, text, html };
}

// ---------- looking people up ----------

type Env = (k: string) => string | undefined;
type Fetch = typeof fetch;

// Every "nothing to send" answer is also written to the function's logs, so a missing email can be traced.
function skip(reason: string): Response {
  console.log('notify-user: skipped -', reason);
  return json({ ignored: true, reason });
}

async function rest(
  base: string,
  key: string,
  path: string,
  doFetch: Fetch
): Promise<any[] | null> {
  try {
    const res = await doFetch(`${base}/rest/v1/${path}`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok)
      console.error('notify-user: lookup failed', path.split('?')[0], res.status, await res.text());
    return res.ok ? ((await res.json()) as any[]) : null;
  } catch (e) {
    console.error('notify-user: lookup threw', path.split('?')[0], String(e));
    return null;
  }
}

// ---------- the handler ----------

export async function handle(req: Request, env: Env, doFetch: Fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  const base = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const webhookSecret = env('WEBHOOK_SECRET');
  const signingSecret = env('UNSUBSCRIBE_SECRET') || webhookSecret;
  if (!base || !serviceKey || !signingSecret) {
    console.error(
      'notify-user: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and WEBHOOK_SECRET are needed'
    );
    return json({ error: 'Not configured' }, 500);
  }

  const url = new URL(req.url);

  // "Unsubscribe": from the page in the app, or one tap in a mail app (a POST to the same link).
  if (url.pathname.endsWith('/unsubscribe')) {
    const id = await readUnsubscribeToken(url.searchParams.get('t'), signingSecret);
    if (!id) return json({ error: 'This link is not valid.' }, 400);
    try {
      const res = await doFetch(`${base}/rest/v1/profiles?id=eq.${id}`, {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          authorization: `Bearer ${serviceKey}`,
          'content-type': 'application/json',
          prefer: 'return=minimal',
        },
        body: JSON.stringify({ email_notifications: false }),
      });
      if (!res.ok) return json({ error: 'Could not update' }, 502);
    } catch {
      return json({ error: 'Could not update' }, 502);
    }
    return json({ ok: true });
  }

  // Otherwise: the Database Webhook for a new notification_outbox row.
  if (!webhookSecret) return json({ error: 'Not configured' }, 500);
  if (req.headers.get('x-webhook-secret') !== webhookSecret)
    return json({ error: 'Not allowed' }, 401);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Bad JSON' }, 400);
  }
  const row = payload?.record;
  if (payload?.type !== 'INSERT' || payload?.table !== 'notification_outbox' || !row) {
    return skip(
      `not a notification_outbox insert (type=${payload?.type}, table=${payload?.table})`
    );
  }
  const kind = row.kind as Kind;
  if (
    !['interest', 'match', 'message', 'reminder'].includes(kind) ||
    !UUID.test(String(row.user_id))
  ) {
    return skip(`unusable row (kind=${row.kind}, user_id=${row.user_id})`);
  }
  const interestId = UUID.test(String(row.interest_id)) ? String(row.interest_id) : null;
  const actorId = UUID.test(String(row.actor_id)) ? String(row.actor_id) : null;

  const resendKey = env('RESEND_API_KEY');
  const from = env('REPORT_FROM');
  if (!resendKey || !from) {
    console.error('notify-user: RESEND_API_KEY and REPORT_FROM must be set');
    return json({ error: 'Not configured' }, 500);
  }

  // The recipient: their current preferences (they may have opted out since) and email address.
  const me = await rest(
    base,
    serviceKey,
    `profiles?select=is_recruiter,notify_lang,email_notifications&id=eq.${row.user_id}&limit=1`,
    doFetch
  );
  if (!me?.[0]) return skip('no such profile (or the profile lookup failed)');
  if (me[0].email_notifications === false) return skip('recipient turned alerts off');

  let email: string | null = null;
  try {
    const res = await doFetch(`${base}/auth/v1/admin/users/${row.user_id}`, {
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
    });
    if (res.ok) email = ((await res.json()) as { email?: string | null }).email ?? null;
  } catch {
    // handled below
  }
  if (!email) return skip('no email address found for the recipient');

  // Who it is about and which job. Employers go by their company name.
  const actorRows = actorId
    ? await rest(
        base,
        serviceKey,
        `profiles?select=name,company_name,is_recruiter&id=eq.${actorId}&limit=1`,
        doFetch
      )
    : null;
  const a = actorRows?.[0];
  const actor = a
    ? oneLine(String((a.is_recruiter ? a.company_name || a.name : a.name) ?? ''))
    : '';

  let job: string | null = null;
  if (interestId) {
    const ints = await rest(
      base,
      serviceKey,
      `interests?select=status,positions(title)&id=eq.${interestId}&limit=1`,
      doFetch
    );
    // The interest was removed (declined) before we got to it, or already answered.
    if (!ints?.[0]) return skip('the interest no longer exists');
    if (kind === 'reminder' && ints[0].status !== 'pending') {
      return skip('interest already answered');
    }
    job = ints[0].positions?.title ?? null;
  }

  const appUrl = (env('APP_URL') || 'https://bulletinjobs.co').replace(/\/$/, '');
  const token = await makeUnsubscribeToken(String(row.user_id), signingSecret);
  const oneClick = `${base}/functions/v1/notify-user/unsubscribe?t=${token}`;
  const lang: Lang = me[0].notify_lang === 'es' ? 'es' : 'en';
  const mail = buildNotice(
    kind,
    lang,
    { recipientIsRecruiter: !!me[0].is_recruiter, actor, job },
    { appUrl, unsubscribeUrl: `${appUrl}/unsubscribe?t=${token}` }
  );

  const res = await doFetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${resendKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: {
        'List-Unsubscribe': `<${oneClick}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    }),
  });
  if (!res.ok) {
    console.error('notify-user: Resend refused the email', res.status, await res.text());
    return json({ error: 'Email failed' }, 502);
  }
  return json({ sent: true });
}

// Only starts the server inside Supabase (Deno); lets the file be imported by a test.
const D = (globalThis as any).Deno;
if (D?.serve) D.serve((req: Request) => handle(req, (k) => D.env.get(k)));
