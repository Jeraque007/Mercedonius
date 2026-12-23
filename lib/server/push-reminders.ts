import 'server-only';

import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
export { getLocalDate } from '../push-reminder-time';

export interface StoredPushSubscription {
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
  time_zone: string;
  device_type: 'mobile' | 'desktop';
  last_sent_local_date: string;
}

export function createPushDatabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error('Push reminders require NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function configureWebPush(): void {
  const publicKey = process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = process.env.WEB_PUSH_VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error('Push reminders require the VAPID public key, private key, and subject.');
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export function getPushErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return undefined;
  const { statusCode } = error as { statusCode?: unknown };
  return typeof statusCode === 'number' ? statusCode : undefined;
}
