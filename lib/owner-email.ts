/** What the owner is told when someone joins or subscribes. Pure helpers; sending is in lib/server/owner-email.ts. */

import type { PlanId } from './access-rules';
import type { TrialDenied } from './trial-guard';

export interface OwnerMessage {
  subject: string;
  text: string;
}

const NO_TRIAL: Record<TrialDenied, string> = {
  pending: 'not started yet',
  device: 'none (a trial was already used on this device)',
  email: 'none (a trial was already used with this email)',
  disposable: 'none (temporary email address)',
  busy_network: 'waiting (many trials from the same internet connection today)',
};

/** Date and time in South Africa, where the owner is. */
function when(date: Date, withTime = true): string {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Johannesburg',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const : {}),
  });
  const part = Object.fromEntries(format.formatToParts(date).map((p) => [p.type, p.value]));
  const day = `${part.day} ${part.month} ${part.year}`;
  return withTime ? `${day} at ${part.hour}:${part.minute} (South African time)` : day;
}

export function newMemberMessage(m: {
  email: string;
  joined: Date;
  trialEndsAt: string;
  trialDenied: TrialDenied | null;
  members: number | null;
}): OwnerMessage {
  return {
    subject: 'New Mercedonius member',
    text: [
      `${m.email} joined on ${when(m.joined)}.`,
      `Free trial: ${m.trialDenied ? NO_TRIAL[m.trialDenied] : `started, ends ${when(new Date(m.trialEndsAt), false)}`}.`,
      ...(m.members === null ? [] : [`Total members: ${m.members}.`]),
    ].join('\n\n'),
  };
}

export function newSubscriberMessage(m: {
  email: string;
  plan: PlanId;
  amount: string;
  paidThrough: string | null;
  test: boolean;
}): OwnerMessage {
  return {
    subject: `${m.test ? 'TEST: ' : ''}New Mercedonius subscriber`,
    text: [
      ...(m.test ? ['This is a PayFast test payment. No money was received.'] : []),
      `${m.email} paid for the ${m.plan} plan.`,
      `Amount: R${m.amount}.`,
      ...(m.paidThrough ? [`Paid until: ${when(new Date(m.paidThrough), false)}.`] : []),
    ].join('\n\n'),
  };
}
