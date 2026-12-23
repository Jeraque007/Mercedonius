# Mercedonius

## My Sky profiles

My Sky verifies an email with Supabase Auth email magic links. After verification,
the app stores the email and optional birth date, time, place, time zone, and
coordinates in `public.users`. Row-level security restricts profile access to
the signed-in user.

Configure these public Supabase project values in the local environment and in
Vercel:

```text
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-or-anon-key>
```

In Supabase, enable email OTP/magic-link sign-in and add the deployed My Sky URL
to the Auth redirect allow list. Apply `supabase/20240101_users.sql` (if the
users table does not already exist), then apply
`supabase/20261029_user_profiles.sql` in the SQL editor or through the project's
migration tooling. The migration makes the profile name optional, adds birth
fields, and scopes profile RLS policies to the authenticated owner. Do not put
a Supabase service-role key in the browser or in `NEXT_PUBLIC_*` variables.

Regional place search uses OpenStreetMap Nominatim; location results include
the resolved coordinates and IANA time zone.

## Device language and location

The interface source language is English. The app detects the browser's
preferred language for its i18next integration and marks the document as
translatable; it does not bundle machine translations for every language.
Translation is therefore controlled by the visitor's browser or device and
may require its translation feature to be enabled. The app cannot force a
browser to translate.

On first load, the app requests device geolocation for local sky calculations.
Coordinates remain in the browser and are not sent to a geocoder. If location
permission is unavailable or denied, the app uses the device time zone for
date/time display but does not invent coordinates; a place can be selected
through regional search instead.

## Install the Mercedonius calendar

The Calendar page can be installed as a standalone PWA from a supported
browser. Its manifest launches `/calendar?view=mercedonius`, opens in
standalone display mode, and provides 180×180 Apple touch and 192×192/512×512
PNG icons. Use **Install app** for browser/device-specific instructions; where
the browser exposes a native install prompt, it is offered there as well.
Selecting a calendar day opens a date popup.

On the Calendar page, selecting a day opens an accessible bottom sheet with
that month's artwork, Mercedonius and Gregorian dates, the computed weekday,
and its symbolic Latin/planetary origin and chakra/frequency details. The
weekday-keyed presentation overlay lives in
`data/chakra-frequency-map.json`; it is separate from the calendar engine and
does not determine or modify the computed weekday.

PWA installation adds the Mercedonius app to the device; it does not subscribe
events to the device's separate calendar application. The `/mercedonius.ics`
feed remains available as a separate endpoint, but is not linked from the
Calendar page.

## Daily push reminders

The Calendar page offers opt-in web push reminders on mobile devices only.
Each notification contains that day's Mercedonius date; tapping it opens the
calendar app directly to the accessible date-details sheet for that date. The
Vercel Hobby cron runs once daily at 00:00 UTC, so the delivery hour varies by
device time zone. Push requires a supported mobile browser, notification
permission, an internet connection, and an installed app on iOS/iPadOS.

Configure these production environment variables:

```text
NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY=<VAPID public key>
WEB_PUSH_VAPID_PRIVATE_KEY=<VAPID private key>
WEB_PUSH_VAPID_SUBJECT=mailto:<maintainer email>
SUPABASE_SERVICE_ROLE_KEY=<server-only Supabase service role key>
CRON_SECRET=<long random secret>
```

Generate a VAPID key pair with `npx web-push generate-vapid-keys`. Keep the
private key, service-role key, and cron secret server-only; only the VAPID
public key uses the `NEXT_PUBLIC_` prefix. Apply
`supabase/20261029_push_subscriptions.sql` to the Supabase project. Configure a
Vercel Cron Job for `/api/cron/daily-reminders` with schedule `0 0 * * *`.
Vercel sends the configured `CRON_SECRET` as a bearer token. Without the
database migration, environment variables, and daily cron job, reminders
cannot be delivered.

Subscriptions are stored per browser installation and can be removed with
**Turn off reminders** on the Calendar page. Expired push endpoints are cleaned
up by the scheduled sender.
Mercedonius
