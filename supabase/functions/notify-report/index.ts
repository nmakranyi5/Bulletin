// Emails you when someone sends a report, app feedback, or an employer application, and emails
// an employer when you decide their application. Deploy it as an Edge Function named
// `notify-report`, then point a Database Webhook at it for each table: `reports` and `feedback`
// (Insert only), `employer_applications` (Insert and Update), `email_codes` (Insert only) and
// `verification_requests` (Insert only: someone sent a license/certification to be checked).
// See "Report email alerts", "Employer approval" and "Email verification" in the README.
//
// Secrets to set (Edge Functions > Secrets, or `supabase secrets set`):
//   RESEND_API_KEY   an API key from resend.com (free tier is plenty)
//   REPORT_ALERT_TO  who gets the alert, e.g. support@bulletinjobs.co (comma-separate several)
//   REPORT_FROM      the sender, on a domain verified in Resend, e.g. "bulletin. <alerts@bulletinjobs.co>"
//   APP_URL          optional, defaults to https://bulletinjobs.co
//   WEBHOOK_SECRET   a long random string. Add the same value as an HTTP header named
//                    x-webhook-secret on each Database Webhook. Required for the two kinds that
//                    email someone other than you (employer decisions and verification codes),
//                    so nobody else can make this function send mail from your domain.
//
// The email carries the reason, the people involved and the note, never the chat itself: open
// Profile > Review reports in the app to read that.

type ReportRow = {
  id?: string;
  reason?: string | null;
  details?: string | null;
  reporter_name?: string | null;
  reported_name?: string | null;
  reported_username?: string | null;
  created_at?: string | null;
};

const REASONS: Record<string, string> = {
  harassment: 'Harassment or rude messages',
  scam: 'Scam, or asking for money',
  fake: 'Fake profile or fake job',
  inappropriate: 'Inappropriate content',
  discrimination: 'Discrimination',
  spam: 'Spam',
  other: 'Something else',
};

type FeedbackRow = {
  kind?: string | null;
  message?: string | null;
  user_name?: string | null;
  user_username?: string | null;
  role?: string | null;
  email?: string | null;
};

const FEEDBACK_KINDS: Record<string, string> = {
  idea: 'Idea',
  problem: 'Problem',
  other: 'Feedback',
};

type ApplicationRow = {
  contact_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  trades?: string[] | null;
  license_number?: string | null;
  license_state?: string | null;
  no_license?: boolean | null;
  no_license_note?: string | null;
  zip?: string | null;
  website?: string | null;
  insurance_paths?: string[] | null;
  insurance_expires?: string | null;
  submitted_at?: string | null;
  decision?: string | null;
  decided_at?: string | null;
  review_note?: string | null;
};

type VerificationRow = {
  user_id?: string | null;
  kind?: string | null;
  license_number?: string | null;
  license_state?: string | null;
  evidence_paths?: string[] | null;
  note?: string | null;
};

// Who sent it (the request row only has an id). Filled in from their profile when we can.
type Submitter = {
  name?: string | null;
  username?: string | null;
  is_recruiter?: boolean | null;
  company_name?: string | null;
} | null;

const VERIFICATION_KINDS: Record<string, string> = {
  epa_608: 'EPA 608 certification',
  electrician_license: 'Electrician license',
  plumbing_license: 'Plumbing license',
  contractor_license: 'Contractor license',
  insurance: 'Insurance certificate',
};

const TRADE_NAMES: Record<string, string> = {
  hvac: 'HVAC',
  plumber: 'Plumbing',
  electrician: 'Electrical',
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Subject lines and headers can't contain line breaks.
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export function buildEmail(report: ReportRow, appUrl = 'https://bulletinjobs.co') {
  const reason = REASONS[report.reason ?? ''] ?? 'A report';
  const reported = oneLine(report.reported_name || 'Someone');
  const username = report.reported_username ? ` (@${oneLine(report.reported_username)})` : '';
  const reporter = oneLine(report.reporter_name || 'A user');
  const details = (report.details ?? '').trim();

  const subject = `New report: ${reason} (${reported})`;
  const lines = [
    `${reporter} reported ${reported}${username}.`,
    `Reason: ${reason}`,
    details ? `What they wrote: ${details}` : 'They did not add any details.',
    '',
    `Review it in the app: Profile > Review reports (${appUrl}).`,
  ];
  const text = lines.join('\n');
  const html =
    `<p><strong>${escapeHtml(reporter)}</strong> reported <strong>${escapeHtml(reported)}${escapeHtml(username)}</strong>.</p>` +
    `<p>Reason: <strong>${escapeHtml(reason)}</strong></p>` +
    (details
      ? `<p>What they wrote:</p><blockquote>${escapeHtml(details).replace(/\n/g, '<br>')}</blockquote>`
      : '<p><em>They did not add any details.</em></p>') +
    `<p>Review it in the app: Profile &gt; Review reports (<a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a>).</p>`;

  return { subject, text, html };
}

export function buildFeedbackEmail(row: FeedbackRow) {
  const kind = FEEDBACK_KINDS[row.kind ?? ''] ?? 'Feedback';
  const name = oneLine(row.user_name || 'Someone');
  const username = row.user_username ? ` (@${oneLine(row.user_username)})` : '';
  const role = row.role ? oneLine(row.role) : null;
  const message = (row.message ?? '').trim();
  const email = row.email ? oneLine(row.email) : null;

  const preview = oneLine(message).slice(0, 60);
  const subject = `${kind}: ${preview}${message.length > preview.length ? '…' : ''}`;
  const who = `${name}${username}${role ? `, ${role}` : ''}`;
  const text = [
    `${kind} from ${who}`,
    '',
    message,
    '',
    email
      ? `They said you can reply to ${email} (just hit reply).`
      : 'They did not leave an email.',
  ].join('\n');
  const html =
    `<p><strong>${escapeHtml(kind)}</strong> from <strong>${escapeHtml(who)}</strong></p>` +
    `<blockquote>${escapeHtml(message).replace(/\n/g, '<br>')}</blockquote>` +
    (email
      ? `<p>They said you can reply to ${escapeHtml(email)} (just hit reply).</p>`
      : '<p><em>They did not leave an email.</em></p>');

  return { subject, text, html, replyTo: email };
}

// To you: someone applied (or sent their application back after a note).
export function buildApplicationEmail(row: ApplicationRow, appUrl = 'https://bulletinjobs.co') {
  const company = oneLine(row.company_name || 'An employer');
  const who = oneLine(row.contact_name || 'Someone');
  const trades = (row.trades ?? []).map((t) => TRADE_NAMES[t] ?? t).join(', ') || 'none picked';
  const license = row.no_license
    ? `NO LICENSE. They wrote: ${oneLine(row.no_license_note || '(nothing)')}`
    : `${oneLine(row.license_state || 'CA')} ${oneLine(row.license_number || '(none)')}`;
  const insurance =
    (row.insurance_paths ?? []).length > 0
      ? `certificate sent, expires ${row.insurance_expires ?? 'unknown'}`
      : 'NOT SENT YET (approval waits for it)';
  const lines = [
    ['Name', who],
    ['Company', company],
    ['Email', oneLine(row.email || '—')],
    ['Mobile', oneLine(row.phone || '—')],
    ['Trades', trades],
    ['License', license],
    ['Zip', oneLine(row.zip || '—')],
    ['Website', oneLine(row.website || '—')],
    ['Insurance', insurance],
  ];
  const subject = `Employer application: ${company}`;
  const text = [
    `${who} applied for an employer account.`,
    '',
    ...lines.map(([k, v]) => `${k}: ${v}`),
    '',
    'Review it in Supabase: SQL editor > select * from employer_review_queue;',
    'Approve by setting profiles.employer_status (write any note on employer_applications.review_note first).',
    appUrl,
  ].join('\n');
  const html =
    `<p><strong>${escapeHtml(who)}</strong> applied for an employer account.</p><ul>` +
    lines.map(([k, v]) => `<li>${escapeHtml(k)}: <strong>${escapeHtml(v)}</strong></li>`).join('') +
    `</ul><p>Review it in Supabase: SQL editor &gt; <code>select * from employer_review_queue;</code><br>` +
    `Approve by setting <code>profiles.employer_status</code> (write any note on <code>employer_applications.review_note</code> first).</p>`;
  return { subject, text, html, replyTo: row.email ? oneLine(row.email) : null };
}

// To the employer: what you decided.
export function buildDecisionEmail(row: ApplicationRow, appUrl = 'https://bulletinjobs.co') {
  const name = oneLine(row.contact_name || 'there');
  const note = (row.review_note ?? '').trim();
  let subject: string;
  let body: string;
  if (row.decision === 'approved') {
    subject = 'You are approved on bulletin.';
    body =
      'Good news: your employer account is approved. You can now post jobs and message people.';
  } else if (row.decision === 'needs_info') {
    subject = 'We need a little more for your bulletin. application';
    body = 'We need a little more before we can approve your employer account.';
  } else {
    subject = 'About your bulletin. application';
    body = 'We were not able to approve your employer account.';
  }
  const open =
    row.decision === 'approved'
      ? `Open bulletin. to get started: ${appUrl}`
      : `Open bulletin. to see what to change and send it back: ${appUrl}`;
  const text = [`Hi ${name},`, '', body, note ? `\nNote from our team: ${note}` : '', '', open]
    .filter((l, i) => l !== '' || i > 0)
    .join('\n');
  const html =
    `<p>Hi ${escapeHtml(name)},</p><p>${escapeHtml(body)}</p>` +
    (note
      ? `<p>Note from our team:</p><blockquote>${escapeHtml(note).replace(/\n/g, '<br>')}</blockquote>`
      : '') +
    `<p>${escapeHtml(open.split(': ')[0])}: <a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a></p>`;
  return { subject, text, html };
}

// To you: someone sent a certification, license or insurance certificate to be checked.
export function buildVerificationEmail(
  row: VerificationRow,
  who: Submitter,
  appUrl = 'https://bulletinjobs.co'
) {
  const what = VERIFICATION_KINDS[row.kind ?? ''] ?? 'A verification';
  const name = oneLine(who?.company_name || who?.name || 'Someone');
  const username = who?.username ? ` (@${oneLine(who.username)})` : '';
  const role = who ? (who.is_recruiter ? 'employer' : 'job seeker') : null;
  const files = (row.evidence_paths ?? []).length;
  const details: [string, string][] = [];
  if (row.license_number) {
    details.push([
      'License',
      `${oneLine(row.license_state || '')} ${oneLine(row.license_number)}`.trim(),
    ]);
  }
  details.push(['Files attached', files ? String(files) : 'none']);
  const note = (row.note ?? '').trim();
  if (note) details.push(['Their note', oneLine(note)]);

  const subject = `Verification to review: ${what} (${name})`;
  const text = [
    `${name}${username}${role ? `, ${role},` : ''} sent in ${what.toLowerCase()} to be checked.`,
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    '',
    `Review it in the app: Profile > Review verifications (${appUrl}).`,
  ].join('\n');
  const html =
    `<p><strong>${escapeHtml(name)}${escapeHtml(username)}</strong>${role ? `, ${role},` : ''} sent in <strong>${escapeHtml(what.toLowerCase())}</strong> to be checked.</p><ul>` +
    details
      .map(([k, v]) => `<li>${escapeHtml(k)}: <strong>${escapeHtml(v)}</strong></li>`)
      .join('') +
    `</ul><p>Review it in the app: Profile &gt; Review verifications (<a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a>).</p>`;
  return { subject, text, html };
}

// To the person verifying their address: the code to type into the app.
export function buildCodeEmail(row: { code?: string | null }, appUrl = 'https://bulletinjobs.co') {
  const code = String(row.code ?? '')
    .replace(/\D/g, '')
    .slice(0, 6);
  const subject = `${code} is your bulletin. code`;
  const text = [
    `Your bulletin. verification code is ${code}.`,
    '',
    'Type it into the app within 15 minutes. If you did not ask for this, you can ignore this email.',
    '',
    appUrl,
  ].join('\n');
  const html =
    `<p>Your bulletin. verification code is:</p>` +
    `<p style="font-size:28px;font-weight:700;letter-spacing:4px">${escapeHtml(code)}</p>` +
    `<p>Type it into the app within 15 minutes. If you did not ask for this, you can ignore this email.</p>`;
  return { subject, text, html };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// Looks the sender up (Supabase gives every Edge Function these two values). If anything goes
// wrong the email is still sent, just without their name.
async function lookupSubmitter(
  userId: unknown,
  env: (k: string) => string | undefined
): Promise<Submitter> {
  const base = env('SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !key || typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) return null;
  try {
    const res = await fetch(
      `${base}/rest/v1/profiles?select=name,username,is_recruiter,company_name&id=eq.${userId}&limit=1`,
      { headers: { apikey: key, authorization: `Bearer ${key}` } }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Submitter[];
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function handle(req: Request, env: (k: string) => string | undefined) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Bad JSON' }, 400);
  }

  // A Database Webhook sends { type: 'INSERT' | 'UPDATE', table, record: {...}, old_record }.
  const table = payload?.table;
  const record = payload?.record;
  let kind: 'report' | 'feedback' | 'application' | 'decision' | 'code' | 'verification' | null =
    null;
  if (record && payload?.type === 'INSERT' && table === 'reports') kind = 'report';
  else if (record && payload?.type === 'INSERT' && table === 'feedback') kind = 'feedback';
  else if (record && payload?.type === 'INSERT' && table === 'email_codes') kind = 'code';
  else if (record && payload?.type === 'INSERT' && table === 'verification_requests') {
    kind = 'verification';
  } else if (
    record &&
    table === 'employer_applications' &&
    (payload?.type === 'INSERT' || payload?.type === 'UPDATE')
  ) {
    const old = payload?.old_record ?? null;
    // Sent in (or sent back): the submit time changed. Decided: the decision time changed.
    if (record.submitted_at && record.submitted_at !== old?.submitted_at) kind = 'application';
    else if (record.decision && record.decided_at && record.decided_at !== old?.decided_at) {
      kind = 'decision';
    }
  }
  if (!kind) return json({ ignored: true });

  // These two email whoever the row names, so only our own webhook (which knows the secret) may
  // ask for them.
  if (kind === 'decision' || kind === 'code') {
    const secret = env('WEBHOOK_SECRET');
    if (!secret) {
      console.error('notify-report: set WEBHOOK_SECRET (and the x-webhook-secret header) first');
      return json({ error: 'Not configured' }, 500);
    }
    if (req.headers.get('x-webhook-secret') !== secret) return json({ error: 'Not allowed' }, 401);
  }

  const key = env('RESEND_API_KEY');
  const to = (env('REPORT_ALERT_TO') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const from = env('REPORT_FROM');
  if (!key || !from || (kind !== 'code' && to.length === 0)) {
    console.error('notify-report: RESEND_API_KEY, REPORT_ALERT_TO and REPORT_FROM must be set');
    return json({ error: 'Not configured' }, 500);
  }

  const appUrl = env('APP_URL') || undefined;
  // Decisions go to the employer (you can be replied to); everything else comes to you.
  let recipients = to;
  let mail: { subject: string; text: string; html: string; replyTo: string | null };
  if (kind === 'feedback') mail = buildFeedbackEmail(record);
  else if (kind === 'application') mail = buildApplicationEmail(record, appUrl);
  else if (kind === 'decision') {
    if (!record.email) return json({ ignored: true, reason: 'no email on the application' });
    recipients = [String(record.email)];
    mail = { ...buildDecisionEmail(record, appUrl), replyTo: to[0] };
  } else if (kind === 'code') {
    if (!record.email) return json({ ignored: true, reason: 'no email on the code' });
    recipients = [String(record.email)];
    mail = { ...buildCodeEmail(record, appUrl), replyTo: null };
  } else if (kind === 'verification') {
    mail = {
      ...buildVerificationEmail(record, await lookupSubmitter(record.user_id, env), appUrl),
      replyTo: null,
    };
  } else mail = { ...buildEmail(record, appUrl), replyTo: null };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    }),
  });

  if (!res.ok) {
    console.error('notify-report: Resend refused the email', res.status, await res.text());
    return json({ error: 'Email failed' }, 502);
  }
  return json({ sent: true });
}

// Only starts the server inside Supabase (Deno); lets the file be imported by a test.
const D = (globalThis as any).Deno;
if (D?.serve) D.serve((req: Request) => handle(req, (k) => D.env.get(k)));
