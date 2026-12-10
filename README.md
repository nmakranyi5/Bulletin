# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Project structure

```
src/app/            Expo Router entry; index.tsx is a thin shell that wires features together
src/features/       One folder per feature (auth, discover, interests, messages, profile)
                    screens + a use-*.ts hook that owns that feature's data
src/components/     Small shared UI pieces (Tag, ChipSelect, TabBar)
src/styles/shared.ts  Styles used by more than one file; single-use styles live in their file
src/constants/app.ts  Layout/swipe constants and the interest limit
lib/                Supabase client, theme, and pure helpers (hvac, chat, auth links)
supabase/migrations/  SQL to run against your Supabase project
```

## Languages

The app is available in English and Spanish. It follows the device language and can be changed
in Profile > Settings > Language (and on the login screen).

Text lives in `lib/i18n/messages/<area>.ts`, with the English and Spanish side by side:
`defineMessages({ 'key': 'English' }, { 'key': 'Español' })`. The Spanish object is typed to have
exactly the same keys as the English one, so a missing translation is a compile error.

- In components: `const t = useT(); t('key', { name })`. Plurals use `key_one` / `key_other` with `count`.
- Outside React (helpers, hooks): `import { t } from 'lib/i18n'`.
- Values stored in the database in English (work types, schedules, roles...) are shown through
  `tv(value)`; add a `val.<English value>` key to translate one.
- To add a language: add it to `LANGUAGES` and the dictionaries in `lib/i18n/core.ts`, extend
  `defineMessages` with the new language, and fill in each area file (the compiler lists what is
  missing).

## Guest mode

Signed-out visitors land on a welcome screen with **Try it out**, **Create account** and **Log in**.
"Try it out" lets them pick a side (looking for work / hiring) and look through Discover without
an account: a short tutorial on made-up practice profiles first, then the real deck. Swiping left
is free; liking, chatting and everything else asks for an account.

To make this work:

1. In the Supabase dashboard, turn on **Authentication > Sign In / Providers > Allow anonymous
   sign-ins** (a guest is an anonymous user, so they can read the deck). Without it, guests only
   see the practice profiles.
2. Run `supabase/migrations/20261204000000_guest_accounts.sql` (or `all-migrations.sql`). It makes
   guests read-only at the database level: no profile, interests, messages or uploads.
3. Creating an account from guest mode upgrades the same user (`updateUser` with email and
   password), so nothing is lost.

Real profiles are blurred for guests (and stripped to a first name and last initial, with no
free text or photos) until they create an account.

Anonymous users pile up, so clear old ones now and then:

```sql
delete from auth.users where is_anonymous and created_at < now() - interval '30 days';
```

## Trade profiles (job seekers)

Job seekers go through a structured wizard instead of uploading a resume: trade (HVAC, plumber,
electrician or all), name, ZIP and city (no street address, no photo at first), certifications and
licenses, travel radius, construction experience, driving record, total experience, physical
capability (lift 50 lb+) and availability. Recruiters can filter the deck by trade, and profiles show
trade badges (a green check once the matching license is verified under Profile > Get verified).

Run `supabase/migrations/20261205000000_trade_profiles.sql` (or `all-migrations.sql`) first: it adds
the new profile columns and the `electrician_license` / `plumbing_license` verification kinds.
Also run `supabase/migrations/20261206000000_position_trade.sql`: job postings now name their trade
(HVAC, plumber or electrician), the EPA 608 requirement only shows for HVAC jobs, and job seekers get
the same trade chips in Discover. Until the first one has run, the app falls back to the older profile fields and saving the new wizard fails.

## Privacy Policy and Terms of Service

Both live in the app as `/privacy` and `/terms` (`src/features/legal`), work signed out, and follow
the app's language (English and Spanish) and theme. The text is plain data in `lib/legal-content.ts`;
edit it there and bump `LEGAL_UPDATED`. They are linked from the welcome screen, the sign-up form
(consent line) and Profile > Settings. Use `https://bulletinjobs.co/privacy` and
`https://bulletinjobs.co/terms` in the App Store / Google Play listings.

The privacy policy says outright that bulletin. does not sell personal data. If that ever changes,
the policy and the sign-up flow must change first. The text is a good-faith draft, not legal advice:
have a lawyer read it, and fill in the company name and governing law once there is an entity.

## Report email alerts

New reports email you (the alert has the reason, the people involved and the note; the chat itself
stays in Profile > Review reports). It is a small Edge Function plus a Database Webhook:

1. Sign up at [resend.com](https://resend.com), add and verify your domain (`bulletinjobs.co`), and
   create an API key.
2. In Supabase, **Edge Functions > Deploy a new function > Via Editor**, name it `notify-report`,
   and paste `supabase/functions/notify-report/index.ts`. (With the CLI:
   `supabase functions deploy notify-report`.)
3. **Edge Functions > Secrets**: add `RESEND_API_KEY`, `REPORT_ALERT_TO` (where alerts go, for
   example `support@bulletinjobs.co`, comma-separate several) and `REPORT_FROM` (for example
   `bulletin. <alerts@bulletinjobs.co>`).
4. **Database > Webhooks > Create a new hook**: table `reports`, event **Insert** only, type
   **Supabase Edge Functions**, function `notify-report`.
5. Add a second hook the same way for **feedback** (Profile > Settings > Send feedback): table
   `feedback`, **Insert** only, function `notify-report`. Replies go straight to the sender when
   they ticked "you can email me back" (the email's Reply-To is theirs). Run
   `supabase/migrations/20261209000000_feedback.sql` first. Read them any time with
   `select created_at, kind, user_name, role, email, message from public.feedback order by created_at desc;`
6. Add a third hook for **employer applications**: table `employer_applications`, events **Insert
   and Update**, function `notify-report` (see "Employer approval" below). It emails you when an
   employer sends in an application and emails the employer when you decide it.
7. Add a fourth hook for **verification requests**: table `verification_requests`, **Insert** only,
   function `notify-report`. It emails you when a job seeker or employer sends in an EPA 608
   card, license or insurance certificate to be checked (name, kind, license number, how many
   files). Review it in the app under Profile > Review verifications. Approving or rejecting
   sends nothing. It needs no secret header, because the email only goes to you.
8. Test it: send yourself a report from a second account, or run in the SQL editor
   `insert into public.reports (reason, reported_name, reporter_name) values ('spam', 'Test', 'Me');`
   and delete the row afterwards.

Marking a report handled does not send anything (only inserts do). If an email never arrives, look
under Edge Functions > notify-report > Logs: a missing secret or an unverified sender domain shows
up there. The logic is covered by a small test you can run with
`node --experimental-strip-types` against the function file.


## Employer approval

New employer accounts apply, then wait for you. Run
`supabase/migrations/20261210000000_employer_approval.sql` and then
`20261211000000_employer_phone_optional.sql`, `20261212000000_employer_grants.sql` and
`20261213000000_review_employers.sql` (all are also in `all-migrations.sql`). If an employer gets "Couldn't load your application", a migration has not been run
(the grey line under the message says which table or permission is missing).
Employers that already exist are approved by the migration (it only does that the first time it
runs), so nobody who is using the app now is locked out.

**What an employer goes through** (all saved after every screen, so they can leave and come back):

1. *Create your account*: name, company, the Terms and Privacy Policy box (starts unticked) and an
   **optional** mobile number with a text code (a line there says asking for a code means agreeing
   to account texts; a confirmed number earns the Phone verified badge). The email and password
   they chose on the sign-up screen stay their log-in.
2. *Business & license*: HVAC / plumbing / electrical (one or more), CSLB license number, zip code,
   optional website. "I don't have a license" swaps the number for a short description and sends
   the application to manual review.
3. *Insurance*: photo or PDF of the certificate (several files allowed) and its expiration date.
   "Add it later" sends the application without it; approval waits until it is in.
4. *Pending*: a checklist of what is done and missing, "We review within one business day", the
   status, and a "Look around" button (the blurred guest deck). If you ask for more information or
   decline, they see your note there and can update and resubmit.

**Reviewing in the app:** a reviewer account (`update public.profiles set is_reviewer = true where
username = 'admin';`) sees submitted applications under Profile > Review verifications (the badge
counts them). Approve stays disabled until a current insurance certificate is in; Needs info and
Decline need a note, which the employer sees. Changing `employer_status` in the dashboard still works.

**What not-approved employers can't do:** post jobs, send interests, accept interests or message
anyone. This is enforced in the database (triggers on `positions`, `interests` and `messages`),
not just hidden in the app. If you move an approved employer back to another status their open
jobs are closed.

**How you approve** (Supabase dashboard > SQL editor):

```sql
-- Who is waiting, what they sent, and what is missing:
select * from employer_review_queue;

-- Ask for more, or decline: write the note first, then change the status.
update employer_applications set review_note = 'Please send a clearer photo of the certificate.'
 where user_id = '...';
update profiles set employer_status = 'needs_info' where id = '...';   -- or 'rejected'

-- Approve:
update profiles set employer_status = 'approved' where id = '...';
```

(You can also change `employer_status` in Table Editor > profiles.) Approving is refused while
the insurance certificate is missing or expired; if you want to approve anyway, set
`insurance_waived = true` on that row of `employer_applications` first. Insurance files are in the
private `verification-docs` bucket, in the employer's folder; open them from Storage in the
dashboard (or the file paths shown in the review queue). The terms/texts agreements are logged in
`employer_consents` with the policy date.

**Mobile verification is switched off for now** (the field and the "Verify your phone" row are
hidden). To turn it on, connect an SMS provider (below) and change `false` to `true` in
`lib/features.ts`.

**Text codes need an SMS provider**. In Supabase: Authentication > Sign In / Providers > Phone, turn it on and connect Twilio
(or another provider). Without that, the "Text me a code" button shows an error, but employers can
skip it and apply anyway. The same code flow is used for the "Verify
phone" badge job seekers can get.

**Seeded or test employers:** employers you insert yourself in SQL start as `pending` and can't post
through the app. Set `employer_status = 'approved'` for them.

## Changing your email

Profile > Settings > **Change email address** asks for the account password (so a borrowed phone
can't swap the email), then asks Supabase for the change. What happens next depends on
Authentication > Sign In / Providers > Email:

- **Confirm email off** (how this project runs): the new address works straight away.
- **Confirm email on**: Supabase sends a link to the new address and the old one keeps working until
  it is tapped. With "Secure email change" on it also asks the old inbox to confirm. The app tells
  the person to check their inbox, and the links come back to the site (add the site URL under
  Authentication > URL Configuration > Redirect URLs).

## Email verification (optional)

Anyone can sign up with any address (email confirmation stays **off** so sign-up is quick), so
people can prove theirs afterwards: Profile > **Get verified** > **Email address** emails a 6-digit code to the
address on the account (good for 15 minutes, 5 wrong tries, one new code a minute, five a day).
What it earns:

- an **Email verified** badge on their card and profile (the address itself is never shown);
- the full **10 interests** at once. Job seekers who have verified none of email, phone or a
  credential can have **3** waiting at a time, which keeps throw-away bot accounts from spamming
  employers. Employers are hand-approved, so they are never capped. An approved credential (EPA
  608, license, insurance) lifts the cap too, and so does verifying a phone (once the
  `PHONE_VERIFICATION` flag is on). Existing job seekers are capped like anyone
  else, but only for new interests: ones already sent stay.

Changing your email address clears the badge until the new one is verified.

Setup (the code is sent by the same Edge Function as the report alerts, so do "Report email
alerts" above first):

1. Run `supabase/migrations/20261215000000_email_verification.sql` in the SQL editor.
2. Edge Functions > `notify-report`: paste the updated `supabase/functions/notify-report/index.ts`
   again (it now knows how to send codes).
3. Edge Functions > Secrets: add `WEBHOOK_SECRET`, a long random string. The kinds of email that go
   to an address chosen by a row (verification codes, employer decisions) now require it, so a
   stranger who finds the function URL can't use it to send mail.
4. Database > Webhooks > Create a new hook: table `email_codes`, event **Insert** only, type
   **Supabase Edge Functions**, function `notify-report`, and add an HTTP header
   `x-webhook-secret` with the same value as the secret.
5. Open your existing **employer_applications** webhook and add the same `x-webhook-secret` header,
   or employers will stop getting their approval/decline emails.

Nobody can read the codes from the app (the table has no grants); to look one up while testing:
`select email, code, expires_at from public.email_codes;`.

## Signing in with a username

The log-in screen takes an **email or a username**. Emails go straight to Supabase. Usernames go
through the `login-username` Edge Function, which finds the account privately, signs in with the
password and hands back only the session. (A plain "look up the email for this username" call
would let anyone collect people's emails from the public usernames, so the app never does that.)
Capitals don't matter; if two usernames differ only by capitals the person is asked to use their
email. Wrong username and wrong password give the same message.

Setup: **Edge Functions > Deploy a new function > Via Editor**, name it `login-username`, and paste
`supabase/functions/login-username/index.ts` (or `supabase functions deploy login-username`). It
needs no secrets and "Verify JWT" stays on. Until it is deployed, typing a username shows "Signing
in with a username isn't available right now. Use your email address instead." and email log-in
keeps working. The function passes the visitor's address on to Supabase so its sign-in rate limits
(Authentication > Rate Limits) still apply per person; if many people ever hit "Too many tries"
together, raise that limit there.

## Bot protection (CAPTCHA)

Sign-up, sign-in, password reset and the "browse as a guest" entry are protected by a
[Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) check (free). It is almost
always invisible: it only shows a tick box when it can't tell a person from a script. A check
happens right before each of those requests (a token works once), and the Supabase server rejects
requests that arrive without a valid one, so scripts can't just skip the page.

The code ships switched **off** (no site key means no check), so nothing changes until you do the
steps below. **Do them in this order**: turning it on in Supabase before the site has the key
would lock everyone out of sign-in.

1. **Create the widget.** Cloudflare dashboard > Turnstile > Add widget. Hostnames: `bulletinjobs.co`
   (add `localhost` if you want to test locally). Mode: **Managed**. Copy the **Site Key** and the
   **Secret Key**.
2. **Give the site the key.** GitHub repo > Settings > Secrets and variables > Actions > **Variables**
   tab > New repository variable `TURNSTILE_SITE_KEY` = the site key (it is public, so a variable is
   fine; the secret key never goes here). Then run the "Deploy web app to GitHub Pages" workflow
   (Actions tab > Run workflow) so the live site is built with it.
3. **Redeploy the `login-username` function** (paste the new
   `supabase/functions/login-username/index.ts`) so usernames can sign in once the check is on.
4. **Turn it on in Supabase.** Authentication > Attack Protection > *Enable CAPTCHA protection*,
   provider **Turnstile**, paste the **Secret Key**, save.
5. Check it: sign out, then sign in, sign up and reset a password on the live site.

Notes:
- Phones: the app shows the same check in a small hidden web view. It uses the site's address
  (`EXPO_PUBLIC_SITE_URL`, default `https://bulletinjobs.co`), which must be on the widget's
  hostname list.
- If the check can't load (offline, a blocker extension) people see "We couldn't confirm you're not
  a bot" and can retry.
- To turn it off: untick it in Supabase first, then (optionally) remove the variable.
- Changing an email asks for the password again and goes through the same check.

## Error monitoring (Sentry)

Crashes and unexpected errors from the live site are reported to Sentry (organization
`bulletin-gb`, project `bulletin`), with the screen path, browser and the steps before the error.
No personal details are attached, session replay is off (the app has private chats and ID
documents), and web addresses in the trail are cut down to the path (`lib/monitoring.ts`).

- **Already on for the live site.** The deploy workflow sets `EXPO_PUBLIC_SENTRY_DSN` (the DSN only
  says where to send errors; it isn't a secret) and the release (the commit). Local runs and tests
  send nothing because they have no DSN.
- **Readable error traces (one step for you).** The live site's code is minified, so traces look
  like `c(entry)` until Sentry has the source maps. Create an auth token: Sentry > Settings >
  Developer Settings > Organization Tokens (or Custom Integrations) > create one with release/
  source map upload access. Then GitHub repo > Settings > Secrets and variables > Actions >
  **Secrets** > New repository secret `SENTRY_AUTH_TOKEN`. The next deploy builds source maps,
  uploads them to Sentry and deletes them from the site. A failed upload never blocks a deploy.
- **Alerts.** In Sentry: Alerts > Create Alert > Issues, so a new error emails you.
- **Quota.** The free plan has a monthly event limit. Tracing is sampled at 10% in production.
- The privacy policy lists Sentry (and the Turnstile bot check) as service providers; have it
  reviewed along with the rest of the legal text.

## Email alerts (new interest, match, message, reply reminder)

People who have **verified their email** (Profile > Get verified) get an email when:

- an employer shows interest in them, or a job seeker in an employer's posting (at most one such
  email an hour per person);
- they match;
- a new chat message arrives (at most one per chat per 30 minutes, and none if they wrote in that
  chat in the last 15 minutes). The message text is never put in the email;
- an interest has waited three quarters of its response window with no answer (2 h urgent, 24 h
  standard, 72 h flexible), once per interest.

Everything is on by default and each email has an **Unsubscribe** link (also the mail client's
one-click unsubscribe). It opens `<APP_URL>/unsubscribe?t=...`, asks to confirm, then turns alerts
off. People can switch them back on in Profile > Settings > **Email alerts**. Emails use the
language the person picked in the app.

How it works: database triggers decide who should get an email and write a row to
`notification_outbox`; a Database Webhook sends the row to the `notify-user` Edge Function, which
looks up the address and sends the mail through Resend. Setup (do "Report email alerts" first so
Resend and the secrets exist):

1. Run `supabase/migrations/20261216000000_email_notifications.sql` in the SQL editor (or re-run
   `supabase/all-migrations.sql`).
2. Edge Functions > **Deploy a new function** named `notify-user`, paste
   `supabase/functions/notify-user/index.ts`, and turn **Verify JWT off** (the webhook and the
   unsubscribe link send no login).
3. Secrets: it reuses `RESEND_API_KEY`, `REPORT_FROM`, `WEBHOOK_SECRET` and `APP_URL`. Optionally
   add `UNSUBSCRIBE_SECRET` (otherwise `WEBHOOK_SECRET` signs the unsubscribe links).
4. Database > Webhooks > Create a new hook: table `notification_outbox`, event **Insert** only,
   type **Supabase Edge Functions**, function `notify-user`, header `x-webhook-secret` with the
   same value as the secret.
5. For reply reminders, enable the **pg_cron** extension (Database > Extensions) and re-run the
   migration (it schedules `queue_reply_reminders()` every 15 minutes). Without pg_cron everything
   else still works.

Rows pile up in `notification_outbox`; to see what was queued:
`select * from public.notification_outbox order by created_at desc limit 20;`.

## Support phone number

The support number lives in `lib/support.ts` (`SUPPORT_PHONE`, `SUPPORT_PHONE_DISPLAY`) next to the
support email. It shows up in Profile > Settings > **Call or text us**, under "Need help?" on the sign-in
and employer-pending screens, and in the contact line of the privacy policy and terms. On a phone
it asks "Call" or "Text" and opens the call or messages app; on a computer (which can't do
either) it shows the number. Change it in that one file.

## Admin overview (see everyone on the app)

Accounts with `is_reviewer = true` get **Profile > Admin overview**: totals (people, job seekers,
employers, employers waiting for approval, new today and this week, verified emails, interests,
matches, messages, open positions and reports) and a list of everyone, newest first. Search by
name, username or company; filter by job seekers, employers, pending approval, sign-up not
finished, hidden from Discover, or reported. Tap a person to see what is public on their profile
plus the email address they signed up with and activity counts (interests sent and received,
matches, messages sent, open positions, reports about them). Search also matches emails. It is
read-only, and it never shows phone numbers, uploaded documents or message text. Only reviewers can call it (the database checks `is_reviewer()`).

Setup: run `supabase/migrations/20261217000000_admin_overview.sql` in the SQL editor, then, once,
`update public.profiles set is_reviewer = true where username = 'admin';` (use your admin
account's username).

## Accessibility

Checked with the axe engine on the main screens (light and dark) plus keyboard, small-screen and
zoom runs. What is in place:

- Text colours keep a contrast of at least 4.5:1 (WCAG AA) on every background (`lib/app-theme.tsx`).
- Every icon-only button has a spoken name (`a11y.*` and `common.*` keys), the tab bars are real
  tabs (`role=tab`, selected state), and the swipe card's "Tap for details" is a button, so the
  details open from the keyboard or a screen reader too.
- Keyboard: every control can be reached with Tab and shows a focus ring.
- Small screens: no sideways scrolling and the Pass/Interested buttons and tab bar stay on screen at
  320 x 480, in landscape, and at 200% zoom.
- "Reduce motion" (phone setting or `prefers-reduced-motion`) turns off the card-opening and badge
  animations (`lib/motion.ts`).
- Tap targets are at least 40 px where there is room; small text links are inline in sentences.

To re-check after a design change: export the web app, serve it, and run axe-core in a browser
(Playwright) on each screen; fix anything marked serious or critical.

## "New version" prompt and offline note (web)

An installed home-screen app can stay open for days, so it would keep running an old build after
a deploy. Every 15 minutes (and when the person comes back to the app, or the connection returns)
the web app checks whether the live site's main script (`entry-<hash>.js`) differs from the one
running. If it does, a small bar says "A new version of bulletin. is ready" with **Refresh** and
**Later** (`lib/app-update.ts`, `src/components/status-banners.tsx`). Nothing to set up: it works
after the next deploy. While the device has no connection, a bar says so.

If you ever change `public/sw.js`, bump `CACHE` in it so old saved files are cleared.
