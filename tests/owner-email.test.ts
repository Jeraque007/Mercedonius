import test from 'node:test';
import assert from 'node:assert/strict';
import { newMemberMessage, newSubscriberMessage } from '../lib/owner-email';

const member = {
  email: 'someone@example.com',
  joined: new Date('2026-12-28T22:05:00Z'),
  trialEndsAt: '2027-01-12T22:05:00Z',
  trialDenied: null,
  members: 24,
};

test('new member email gives the South African date and time', () => {
  assert.deepEqual(newMemberMessage(member), {
    subject: 'New Mercedonius member',
    text: 'someone@example.com joined on 29 December 2026 at 00:05 (South African time).\n\nFree trial: started, ends 13 January 2027.\n\nTotal members: 24.',
  });
});

test('new member email says why there is no trial, and leaves out an unknown total', () => {
  const { text } = newMemberMessage({ ...member, trialDenied: 'device', members: null });
  assert.match(text, /Free trial: none \(a trial was already used on this device\)\./);
  assert.doesNotMatch(text, /Total members/);
});

test('a PayFast test payment can never look like real money', () => {
  const sale = { email: 'a@example.com', plan: 'annual' as const, amount: '549.00', paidThrough: '2027-12-28T10:00:00Z', test: true };
  assert.match(newSubscriberMessage(sale).subject, /^TEST: /);
  assert.match(newSubscriberMessage(sale).text, /No money was received/);
  assert.equal(newSubscriberMessage({ ...sale, test: false }).subject, 'New Mercedonius subscriber');
  assert.match(newSubscriberMessage({ ...sale, test: false }).text, /^a@example\.com paid for the annual plan\.\n\nAmount: R549\.00\.\n\nPaid until: 28 December 2027\.$/);
});
