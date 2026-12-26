/**
 * Access rules — who may use the interactive (paid) features.
 *
 * Pure functions only (no database, no clock reads) so they can be unit
 * tested. The server stores one AccessRecord per signed-in user in the
 * Supabase `subscriptions` table; see supabase/20261223_access.sql.
 *
 *  - Each person gets one 15-day free trial, starting at first sign-in.
 *    lib/trial-guard.ts explains when a new account gets none.
 *  - Monthly plan: PayFast recurring billing. Each successful charge extends
 *    `paid_through` by one month. A short grace period covers PayFast
 *    charging a little after the period ends.
 *  - Annual plan: one-off payment. Extends `paid_through` by one year.
 *  - Paying early never loses time: an extension starts from whichever is
 *    later, now or the current `paid_through`.
 */

import type { TrialDenied } from './trial-guard';

export type PlanId = 'monthly' | 'annual';
export type SubscriptionStatus = 'active' | 'cancelled';

export const TRIAL_DAYS = 15;
/** Days of access kept after a monthly period ends, while PayFast retries. */
export const MONTHLY_GRACE_DAYS = 3;

export const PLAN_PRICES_USD: Readonly<Record<PlanId, number>> = {
  monthly: 2.99,
  annual: 29.99,
};

export interface AccessRecord {
  trial_ends_at: string;
  plan: PlanId | null;
  paid_through: string | null;
  subscription_status: SubscriptionStatus | null;
  /** Why this account got no trial; null or absent when it had one. */
  trial_denied?: TrialDenied | null;
}

export type AccessReason = 'subscription' | 'trial' | 'none';

export interface AccessState {
  hasAccess: boolean;
  reason: AccessReason;
  trialEndsAt: string;
  paidThrough: string | null;
  plan: PlanId | null;
  subscriptionStatus: SubscriptionStatus | null;
  trialDenied: TrialDenied | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isPlanId(value: unknown): value is PlanId {
  return value === 'monthly' || value === 'annual';
}

export function trialEndsAt(start: Date): Date {
  return new Date(start.getTime() + TRIAL_DAYS * DAY_MS);
}

/** Moment until which paid access lasts, including the monthly grace period. */
export function paidAccessEnd(record: Pick<AccessRecord, 'plan' | 'paid_through'>): Date | null {
  if (!record.paid_through) return null;
  const end = new Date(record.paid_through);
  if (Number.isNaN(end.getTime())) return null;
  if (record.plan === 'monthly') return new Date(end.getTime() + MONTHLY_GRACE_DAYS * DAY_MS);
  return end;
}

export function evaluateAccess(record: AccessRecord, now: Date): AccessState {
  const base = {
    trialEndsAt: record.trial_ends_at,
    paidThrough: record.paid_through,
    plan: record.plan,
    subscriptionStatus: record.subscription_status,
    trialDenied: record.trial_denied ?? null,
  };
  const paidEnd = paidAccessEnd(record);
  if (paidEnd && now < paidEnd) return { ...base, hasAccess: true, reason: 'subscription' };
  const trialEnd = new Date(record.trial_ends_at);
  // A refused account never counts as on trial, even if the database clock runs ahead.
  if (!record.trial_denied && !Number.isNaN(trialEnd.getTime()) && now < trialEnd) {
    return { ...base, hasAccess: true, reason: 'trial' };
  }
  return { ...base, hasAccess: false, reason: 'none' };
}

/** Add whole calendar months in UTC, clamping to the month's last day (Jan 31 + 1 → Feb 28/29). */
export function addUtcMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/** New `paid_through` after a successful payment for `plan` at `paidAt`. */
export function extendPaidThrough(currentPaidThrough: string | null, plan: PlanId, paidAt: Date): Date {
  const current = currentPaidThrough ? new Date(currentPaidThrough) : null;
  const start = current && !Number.isNaN(current.getTime()) && current > paidAt ? current : paidAt;
  return addUtcMonths(start, plan === 'monthly' ? 1 : 12);
}

/** PayFast amounts are strings like "53.01"; compare in cents. */
export function amountsMatch(expectedZar: number | string, receivedZar: string | undefined): boolean {
  if (receivedZar === undefined) return false;
  const expected = Math.round(Number(expectedZar) * 100);
  const received = Math.round(Number(receivedZar) * 100);
  return Number.isFinite(expected) && Number.isFinite(received) && expected === received;
}
