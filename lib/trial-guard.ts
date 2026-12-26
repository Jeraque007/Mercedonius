/**
 * Trial guard — one free trial per person. Pure helpers; the decision itself
 * is made in the database by start_trial() (supabase/20261226_trial_guard.sql).
 */

/** New trials allowed from one internet connection in 24 hours. Generous on
 * purpose: mobile networks put many customers behind one address. */
export const TRIALS_PER_IP_PER_DAY = 10;

export type TrialDenied = 'pending' | 'device' | 'email' | 'disposable' | 'busy_network';

/** The same inbox always gives the same text: ignores capitals, +tags and Gmail's dots. */
export function canonicalEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const at = clean.lastIndexOf('@');
  if (at < 1) return clean;
  let domain = clean.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  let name = clean.slice(0, at).split('+')[0] || clean.slice(0, at);
  if (domain === 'gmail.com') name = name.replace(/\./g, '');
  return `${name}@${domain}`;
}

// Well-known throwaway inbox services. Add more here as they turn up.
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com', '10minutemail.net', '20minutemail.com', '33mail.com', 'burnermail.io',
  'discard.email', 'dispostable.com', 'emailondeck.com', 'fakeinbox.com', 'fakemail.net',
  'getairmail.com', 'getnada.com', 'grr.la', 'guerrillamail.biz', 'guerrillamail.com',
  'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org',
  'guerrillamailblock.com', 'inboxbear.com', 'inboxkitten.com', 'mail-temp.com', 'mail.tm',
  'mailcatch.com', 'maildrop.cc', 'mailinator.com', 'mailinator.net', 'mailnesia.com',
  'mailsac.com', 'mintemail.com', 'moakt.com', 'mohmal.com', 'mytemp.email', 'sharklasers.com',
  'spam4.me', 'spamgourmet.com', 'temp-mail.io', 'temp-mail.org', 'tempail.com', 'tempinbox.com',
  'tempmail.com', 'tempmail.dev', 'tempmail.net', 'tempmailo.com', 'tempr.email',
  'throwawaymail.com', 'trashmail.com', 'trashmail.de', 'trashmail.net', 'yopmail.com',
  'yopmail.fr', 'yopmail.net',
]);

/** True for a known throwaway service, including its subdomains. */
export function isDisposableEmail(email: string): boolean {
  const parts = email.trim().toLowerCase().split('@').pop()!.split('.');
  return parts.some((_, i) => DISPOSABLE_DOMAINS.has(parts.slice(i).join('.')));
}

/** One home or phone connection owns a whole IPv6 /64, so only that part counts. */
export function networkOf(ip: string | null | undefined): string | null {
  const clean = (ip ?? '').split(',')[0].trim().toLowerCase();
  if (!clean) return null;
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/.exec(clean);
  if (v4) return v4[1];
  if (!clean.includes(':')) return null;
  const [head, tail] = clean.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const groups = tail === undefined
    ? start
    : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

/** What to tell a signed-in person who has no access. */
export function noAccessMessage(denied: TrialDenied | null | undefined): string {
  switch (denied) {
    case 'device':
      return 'A free trial was already used on this device.';
    case 'email':
      return 'A free trial was already used with this email.';
    case 'disposable':
      return 'Free trials are not available for temporary email addresses.';
    case 'busy_network':
      return 'Many free trials started from your internet connection today. Please try again tomorrow.';
    default:
      return 'Your free trial has ended.';
  }
}
