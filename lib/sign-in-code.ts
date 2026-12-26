/** Sign-in codes: helpers shared by the sign-in window and the My Sky email form. */

const PENDING_KEY = 'mercedonius_pending_sign_in';
const PENDING_MS = 60 * 60 * 1000;

/** Digits only: people paste codes with spaces or dashes. */
export function cleanCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 10);
}

/** Supabase codes are 6 to 10 digits, depending on the project's setting. */
export function isCompleteCode(code: string): boolean {
  return /^\d{6,10}$/.test(code);
}

export function emailDomain(email: string): string {
  return email.trim().split('@')[1]?.toLowerCase() ?? '';
}

export function parsePending(raw: string | null, now: number): string | null {
  if (!raw) return null;
  try {
    const { email, at } = JSON.parse(raw);
    return typeof email === 'string' && typeof at === 'number' && now - at >= 0 && now - at < PENDING_MS ? email : null;
  } catch {
    return null;
  }
}

/** Phones may close the app while the user reads the email, so the waiting address is kept for an hour. */
export function readPendingEmail(): string | null {
  try {
    return parsePending(window.localStorage.getItem(PENDING_KEY), Date.now());
  } catch {
    return null;
  }
}

export function writePendingEmail(email: string | null): void {
  try {
    if (email) window.localStorage.setItem(PENDING_KEY, JSON.stringify({ email, at: Date.now() }));
    else window.localStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage blocked: the code can still be typed while the app stays open */
  }
}
