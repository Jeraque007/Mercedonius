# Payments and access — how it works and how to deploy it

## What visitors can do

| Who | Can do |
|---|---|
| Not signed in | Browse: today's date, the sundial image, the month grids (previous/next month, Dual / Mercedonius / Gregorian), Local Sky and Zodiac Ring pages. |
| Signed in, within 15 days of first sign-in | Everything (free trial, no card). |
| Monthly subscriber ($2.99, renews monthly via PayFast) | Everything, until 3 days after the last paid month if a renewal fails. |
| Annual buyer ($29.99 once-off) | Everything for 12 months. No renewal. |
| Trial or paid time ended | Back to browsing only. |

Locked features: sundial sections, tapping a day for its details, daily phone
reminders, location settings, the My Sky birth chart, and the personal
phone-calendar (iCal) feed.

The server decides access. The app only mirrors the answer to lock buttons.
Every paid API route checks again on the server:
`/api/push-subscriptions`, `/api/location/search`, `/mercedonius.ics`, and the
daily reminder sender.

## One free trial per person

`/api/access` asks the database function `start_trial()` for a trial when an
account first signs in. No trial is given when:

| `subscriptions.trial_denied` | Meaning |
|---|---|
| `device` | Another account already used a trial on this device (random cookie, not readable by page scripts). |
| `email` | The same inbox used one, ignoring capitals, `+tags` and Gmail dots. |
| `disposable` | A known throwaway email service (list in `lib/trial-guard.ts`). |
| `busy_network` | 10 trials already started from this connection in 24 hours. Checked again on the next visit. |
| `pending` | Row made by another route; decided on the next `/api/access` call. |

These people can still sign in and subscribe. Existing accounts keep the trial
they have; their devices are remembered on their next visit. `trial_claims` holds
keyed hashes only. The key is `SUPABASE_SERVICE_ROLE_KEY`, so changing that key
makes the guard forget earlier trials.

Clearing the browser's data, or using another browser or device with a real new
email address, still gets a new trial. Asking for a card would be the next step.

To give someone a trial by hand, run this in the Supabase SQL editor:

```sql
update public.subscriptions
set trial_ends_at = now() + interval '15 days', trial_denied = null
where user_id = (select id from auth.users where email = 'person@example.com');
```

## How a payment becomes access

1. The user signs in by typing a code sent to their email (Supabase). The first sign-in creates
   their `subscriptions` row and starts the 15-day trial, if they are allowed one.
2. "Monthly" or "Annual" calls `/api/payfast/initiate`, which records a
   pending row in `payments` (with the expected amount in rand) and returns
   signed PayFast form fields. The buyer's account email and user id are sent
   with the payment.
3. PayFast sends a notification (ITN) to `/api/payfast/notify`. It counts only
   if the merchant id, signature, PayFast's own confirmation, the pending
   payment, the account and the amount all match. Each notification is
   processed once.
4. A completed payment extends `paid_through` by 1 month (monthly) or
   12 months (annual), starting from the later of now or the current end.
5. Returning to `/payment/success` grants nothing; that page only shows
   what the notification recorded.

Monthly subscribers can cancel in **Settings → Account**. That stops PayFast
billing through PayFast's subscription API; access lasts until the end of the
paid month.

## Deployment checklist

### 1. PayFast

- [ ] **Change the passphrase** in the PayFast dashboard (Settings → Security).
      The old one was published in this repository's history.
- [ ] Enable **Recurring Billing / Subscriptions** on the merchant account
      (required for the monthly plan).
- [ ] Keep the same passphrase in the environment variables below. A
      passphrase is required for subscriptions.

### 2. Supabase

- [ ] Run the SQL migrations in `supabase/` in date order, including
      `20261223_access.sql` (subscriptions, payments, payment_events, and
      `user_id` on push_subscriptions).
- [ ] Run `20261226_trial_guard.sql` **before** deploying the app version that
      uses it. Without it, `/api/access` fails and signed-in users are view-only.
- [ ] Run `20261227_birthday_email.sql` **before** deploying the app version that
      uses it. Without it, My Sky cannot save emails or birth details.
- [ ] Authentication → URL configuration: set the Site URL to the production
      address and add `https://<your-domain>/**` to the allowed redirect URLs.
- [ ] Authentication → Emails → SMTP Settings: connect a mail service whose
      sender address is on your own domain. Without it, sign-in emails fail.
- [ ] Authentication → Emails → Templates: in **both** "Confirm sign up" (new
      users) and "Magic Link" (returning users), send the code `{{ .Token }}`
      and remove the link `{{ .ConfirmationURL }}`. The app asks for a code. A
      link signs in whichever browser the mail app opens, not the installed app,
      and mail scanners that open links can use it up first.
- [ ] Email sign-in enabled, and the hourly email limit (Rate Limits) high
      enough for the visitors you expect.

### 3. Vercel environment variables

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Without these, nobody can sign in and the whole app is view-only. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Never expose to the browser. |
| `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE` | Live. Checkout is refused if any is missing. Ignored while `PAYFAST_SANDBOX=true`. If the older name `PAYFAST_SECURITY_PASSPHRASE` is also set, it wins. Redeploy after any change. |
| `PAYFAST_SANDBOX=true` + `PAYFAST_SANDBOX_MERCHANT_ID`, `PAYFAST_SANDBOX_MERCHANT_KEY`, `PAYFAST_SANDBOX_SALT_PASSPHRASE` | For sandbox testing only (e.g. preview deployments). |
| `NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`, `WEB_PUSH_VAPID_SUBJECT` | Daily phone reminders. |
| `CRON_SECRET` | Vercel sends it to the daily reminder and birthday email jobs. |
| `SMTP_HOST`, `SMTP_PORT` (465 if left out), `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` (`Mercedonius <address@your-domain>`) | Birthday emails, sent daily at 06:00 UTC. Use the same values as Supabase → Authentication → SMTP Settings. None are sent until these are set. They also send the owner an email for each new member and new subscriber. |
| `OWNER_EMAIL` | Optional. Where the new member and new subscriber emails go. Without it they go to the `EMAIL_FROM` address. |

`NEXT_PUBLIC_PAYMENT_MODE` is no longer used.

### 4. Test in the sandbox before going live

1. Deploy a preview with `PAYFAST_SANDBOX=true` and the sandbox keys.
2. Sign in with a real email. Check Settings → Account shows "Free trial until …".
3. Buy the monthly plan with PayFast's sandbox test buyer. The success page
   should change to "Payment Successful" within about a minute.
   Check `payments.status = complete` and `subscriptions.paid_through` about a month ahead.
4. Cancel in Settings → Account. Check `subscription_status = cancelled`
   and the PayFast sandbox dashboard shows the subscription cancelled.
5. Buy the annual plan with a second account. `paid_through` should be 12 months ahead.
6. In Supabase, set a test account's `trial_ends_at` to the past and confirm
   the app becomes view-only and reminders stop.

## Notes

- The old public iCal address (`/mercedonius.ics` with no key) now returns
  "needs a personal link". Subscribers get their own link in Settings → Account.
- Reminder sign-ups made before this change have no account attached. They
  stop receiving reminders until the user turns reminders on again while
  signed in.
