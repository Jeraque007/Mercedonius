import 'server-only';

import { createHmac } from 'node:crypto';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  evaluateAccess,
  TRIAL_DAYS,
  type AccessRecord,
  type AccessState,
} from '../access-rules';
import {
  canonicalEmail,
  isDisposableEmail,
  networkOf,
  noAccessMessage,
  TRIALS_PER_IP_PER_DAY,
} from '../trial-guard';

/**
 * Server-side Supabase access (service role — bypasses row level security).
 * Never import this from client components.
 */

export class ServiceUnavailableError extends Error {}

export function createServiceDatabaseClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new ServiceUnavailableError(
      'The server needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/** The signed-in user from an `Authorization: Bearer <Supabase access token>` header, or null. */
export async function getRequestUser(db: SupabaseClient, req: Request): Promise<User | null> {
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  const { data, error } = await db.auth.getUser(match[1].trim());
  if (error || !data.user) return null;
  return data.user;
}

const ACCESS_COLUMNS = 'trial_ends_at,plan,paid_through,subscription_status,trial_denied,feed_token';

export interface StoredAccessRecord extends AccessRecord {
  feed_token: string;
}

/** Keyed hash, so the database never holds the email, device marker or IP itself. */
function guardKey(kind: 'email' | 'device' | 'ip', value: string): string {
  return createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(`mercedonius-trial:${kind}:${value}`)
    .digest('hex');
}

/**
 * Start the user's 15-day trial if they are allowed one. Only /api/access
 * calls this, because only that route knows the device. Does nothing for an
 * account that already has its answer, apart from remembering the device.
 */
export async function startTrialIfAllowed(
  db: SupabaseClient,
  user: User,
  device: string,
  ip: string | null,
): Promise<void> {
  const email = user.email ?? user.id;
  const network = networkOf(ip);
  const { error } = await db.rpc('start_trial', {
    p_user_id: user.id,
    p_email_key: guardKey('email', canonicalEmail(email)),
    p_device_key: guardKey('device', device),
    p_ip_key: network ? guardKey('ip', network) : null,
    p_disposable: isDisposableEmail(email),
    p_trial_days: TRIAL_DAYS,
    p_ip_daily_limit: TRIALS_PER_IP_PER_DAY,
  });
  if (error) throw new Error(`Could not start the trial: ${error.message}`);
}

/**
 * Read the user's access record, creating it if missing. A row created here
 * has no trial yet ('pending'), so no other route can be used to skip the
 * checks in startTrialIfAllowed().
 */
export async function ensureAccessRecord(db: SupabaseClient, userId: string, now = new Date()): Promise<StoredAccessRecord> {
  const { error: insertError } = await db.from('subscriptions').upsert(
    {
      user_id: userId,
      trial_started_at: now.toISOString(),
      trial_ends_at: now.toISOString(),
      trial_denied: 'pending',
    },
    { onConflict: 'user_id', ignoreDuplicates: true },
  );
  if (insertError) throw new Error(`Could not create access: ${insertError.message}`);

  const { data, error } = await db
    .from('subscriptions')
    .select(ACCESS_COLUMNS)
    .eq('user_id', userId)
    .single();
  if (error || !data) throw new Error(`Could not read access: ${error?.message ?? 'no row'}`);
  return data as StoredAccessRecord;
}

/**
 * True exactly once per account: for the request that creates its access row.
 * The row starts as 'pending', which startTrialIfAllowed() then decides.
 */
export async function isFirstVisit(db: SupabaseClient, userId: string, now = new Date()): Promise<boolean> {
  const { data, error } = await db
    .from('subscriptions')
    .upsert(
      {
        user_id: userId,
        trial_started_at: now.toISOString(),
        trial_ends_at: now.toISOString(),
        trial_denied: 'pending',
      },
      { onConflict: 'user_id', ignoreDuplicates: true },
    )
    .select('user_id');
  if (error) throw new Error(`Could not create access: ${error.message}`);
  return data.length > 0;
}

/** Access state for a user. */
export async function getUserAccess(db: SupabaseClient, userId: string, now = new Date()): Promise<AccessState & { feedToken: string }> {
  const record = await ensureAccessRecord(db, userId, now);
  return { ...evaluateAccess(record, now), feedToken: record.feed_token };
}

/**
 * Resolve the request's user and require current access.
 * Returns a Response to send back when access is refused.
 */
export async function requireAccess(
  db: SupabaseClient,
  req: Request,
): Promise<{ user: User } | { response: Response }> {
  const user = await getRequestUser(db, req);
  if (!user) {
    return { response: Response.json({ error: 'Please sign in first.', code: 'signed_out' }, { status: 401 }) };
  }
  const access = await getUserAccess(db, user.id);
  if (!access.hasAccess) {
    return {
      response: Response.json(
        { error: `${noAccessMessage(access.trialDenied)} Subscribe to use this feature.`, code: 'no_access' },
        { status: 403 },
      ),
    };
  }
  return { user };
}
