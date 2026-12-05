// Emails you when someone sends a report, or app feedback. Deploy it as an Edge Function named
// `notify-report`, then point a Database Webhook at it for each table: `reports` and `feedback`,
// Insert only (see "Report email alerts" in the README).
//
// Secrets to set (Edge Functions > Secrets, or `supabase secrets set`):
//   RESEND_API_KEY   an API key from resend.com (free tier is plenty)
//   REPORT_ALERT_TO  who gets the alert, e.g. support@bulletinjobs.co (comma-separate several)
//   REPORT_FROM      the sender, on a domain verified in Resend, e.g. "bulletin. <alerts@bulletinjobs.co>"
//   APP_URL          optional, defaults to https://bulletinjobs.co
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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function handle(req: Request, env: (k: string) => string | undefined) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Bad JSON' }, 400);
  }

  // A Database Webhook sends { type: 'INSERT', table: 'reports' | 'feedback', record: {...} }.
  const table = payload?.table;
  if (
    payload?.type !== 'INSERT' ||
    (table !== 'reports' && table !== 'feedback') ||
    !payload?.record
  ) {
    return json({ ignored: true });
  }

  const key = env('RESEND_API_KEY');
  const to = (env('REPORT_ALERT_TO') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const from = env('REPORT_FROM');
  if (!key || to.length === 0 || !from) {
    console.error('notify-report: RESEND_API_KEY, REPORT_ALERT_TO and REPORT_FROM must be set');
    return json({ error: 'Not configured' }, 500);
  }

  const mail =
    table === 'feedback'
      ? buildFeedbackEmail(payload.record)
      : { ...buildEmail(payload.record, env('APP_URL') || undefined), replyTo: null };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from,
      to,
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
