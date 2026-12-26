import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAccess } from '../lib/access-rules';
import { canonicalEmail, isDisposableEmail, networkOf, noAccessMessage } from '../lib/trial-guard';

test('one inbox written many ways counts once', () => {
  for (const e of ['Me.Name@gmail.com', 'mename+2@gmail.com', ' m.e.n.a.m.e+x+y@GoogleMail.com ']) {
    assert.equal(canonicalEmail(e), 'mename@gmail.com');
  }
  assert.equal(canonicalEmail('Jo+trial@outlook.com'), 'jo@outlook.com');
});

test('different people stay different', () => {
  assert.notEqual(canonicalEmail('j.smith@outlook.com'), canonicalEmail('jsmith@outlook.com'));
  assert.notEqual(canonicalEmail('jo@gmail.com'), canonicalEmail('jo@outlook.com'));
  assert.equal(canonicalEmail('+a@x.com'), '+a@x.com');
});

test('throwaway inboxes are recognised, ordinary ones are not', () => {
  assert.ok(isDisposableEmail('a@Mailinator.com'));
  assert.ok(isDisposableEmail('a@inbox.yopmail.com'));
  for (const e of ['a@gmail.com', 'a@outlook.com', 'a@sae963.com', 'a@notmailinator.com']) {
    assert.ok(!isDisposableEmail(e), e);
  }
});

test('IPv6 counts by connection, IPv4 by address', () => {
  assert.equal(networkOf('41.0.0.7, 10.0.0.1'), '41.0.0.7');
  assert.equal(networkOf('::ffff:41.0.0.7'), '41.0.0.7');
  assert.equal(networkOf('2c0f:F4C0:0012:34::9'), '2c0f:f4c0:12:34');
  assert.equal(networkOf('2c0f:f4c0:12:34:a:b:c:d'), '2c0f:f4c0:12:34');
  assert.equal(networkOf('2c0f::1'), '2c0f:0:0:0');
  assert.equal(networkOf(null), null);
  assert.equal(networkOf('unknown'), null);
});

test('each refusal is explained; ended trials keep the usual wording', () => {
  assert.match(noAccessMessage('device'), /this device/);
  assert.match(noAccessMessage('busy_network'), /tomorrow/);
  assert.equal(noAccessMessage(null), 'Your free trial has ended.');
});

test('a refused account is never on trial, whatever the clocks say', () => {
  const now = new Date('2026-12-26T12:00:00Z');
  const row = { trial_ends_at: '2026-12-26T12:00:05Z', plan: null, paid_through: null, subscription_status: null };
  assert.equal(evaluateAccess({ ...row, trial_denied: 'device' }, now).hasAccess, false);
  assert.equal(evaluateAccess({ ...row, trial_denied: null }, now).hasAccess, true);
  const paid = { ...row, trial_denied: 'device' as const, plan: 'annual' as const, paid_through: '2027-12-26T12:00:00Z' };
  assert.equal(evaluateAccess(paid, now).reason, 'subscription');
});
