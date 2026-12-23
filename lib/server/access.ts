import 'server-only';

import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  evaluateAccess,
  trialEndsAt,
  type AccessRecord,
  type AccessState,
} from '../access-rules';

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

const ACCESS_COLUMNS = 'trial_ends_at,plan,paid_through,subscription_status,feed_token';

export interface StoredAccessRecord extends AccessRecord {
  feed_token: string;
}

/**
 * Read the user's access record, creating it on first sign-in. Creating the
 * row starts the 15-day trial; the insert is ignored if a row already exists,
 * so each account gets exactly one trial.
 */
export async function ensureAccessRecord(db: SupabaseClient, userId: string, now = new Date()): Promise<StoredAccessRecord> {
  const { error: insertError } = await db.from('subscriptions').upsert(
    {
      user_id: userId,
      trial_started_at: now.toISOString(),
      trial_ends_at: trialEndsAt(now).toISOString(),
    },
    { onConflict: 'user_id', ignoreDuplicates: true },
  );
  if (insertError) throw new Error(`Could not start the trial: ${insertError.message}`);

  const { data, error } = await db
    .from('subscriptions')
    .select(ACCESS_COLUMNS)
    .eq('user_id', userId)
    .single();
  if (error || !data) throw new Error(`Could not read access: ${error?.message ?? 'no row'}`);
  return data as StoredAccessRecord;
}

/** Access state for a user, starting their trial if this is their first visit. */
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
        { error: 'Your free trial has ended. Subscribe to keep using this feature.', code: 'no_access' },
        { status: 403 },
      ),
    };
  }
  return { user };
}
