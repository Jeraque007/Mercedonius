import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'crypto';

import {
  buildPayFastFields,
  generateApiSignature,
  generatePayFastSignature,
  getPayFastConfig,
  parsePayFastParams,
  PayFastConfigError,
  pfEncode,
  verifyPayFastSignature,
  type PayFastConfig,
} from '../app/lib/payfast';

const CONFIG: PayFastConfig = {
  sandbox: true,
  merchantId: '100',
  merchantKey: 'key',
  passphrase: 'salt / x',
  processUrl: 'https://sandbox.payfast.co.za/eng/process',
  validateUrl: 'https://sandbox.payfast.co.za/eng/query/validate',
};

describe('PayFast signature handling', () => {
  test('uses PHP-compatible form encoding', () => {
    assert.equal(pfEncode('https://example.com/a b'), 'https%3A%2F%2Fexample.com%2Fa+b');
    assert.equal(pfEncode("! ' ( ) * ~ /"), '%21+%27+%28+%29+%2A+%7E+%2F');
  });

  test('parses form-encoded ITN values and verifies signatures in received order', () => {
    const params = {
      merchant_id: '100',
      return_url: 'https://example.com/a b',
      item_description: 'A/B + C',
    };
    const signature = generatePayFastSignature(params, 'salt / x');
    const body = new URLSearchParams({ ...params, signature }).toString();
    const parsed = parsePayFastParams(body);

    assert.deepEqual(parsed, { ...params, signature });
    assert.equal(verifyPayFastSignature(parsed, 'salt / x'), true);
    assert.equal(verifyPayFastSignature(parsed, 'wrong salt'), false);
  });

  test('ITN verification includes blank fields, as PayFast signs them', () => {
    const itn = { m_payment_id: 'MER-1', custom_str3: '', payment_status: 'COMPLETE' };
    const signedWithBlanks = generatePayFastSignature(itn, 'salt', { includeEmpty: true });
    assert.equal(verifyPayFastSignature({ ...itn, signature: signedWithBlanks }, 'salt'), true);
    const signedWithoutBlanks = generatePayFastSignature(itn, 'salt');
    assert.notEqual(signedWithBlanks, signedWithoutBlanks);
  });

  test('rejects malformed signatures', () => {
    assert.equal(verifyPayFastSignature({ merchant_id: '100', signature: 'invalid' }, 'salt'), false);
  });
});

describe('PayFast API signature', () => {
  test('sorts variables alphabetically with the passphrase included', () => {
    const vars = { version: 'v1', timestamp: '2026-12-24T10:15:00', 'merchant-id': '100' };
    const expected = createHash('md5')
      .update('merchant-id=100&passphrase=salt+x&timestamp=2026-12-24T10%3A15%3A00&version=v1')
      .digest('hex');
    assert.equal(generateApiSignature(vars, 'salt x'), expected);
  });
});

describe('PayFast configuration', () => {
  test('refuses to run without credentials instead of using built-in keys', () => {
    assert.throws(() => getPayFastConfig({ PAYFAST_SANDBOX: 'true' }), PayFastConfigError);
    assert.throws(() => getPayFastConfig({}), PayFastConfigError);
  });

  test('live mode uses the PayFast checkout, not the merchant dashboard', () => {
    const config = getPayFastConfig({
      PAYFAST_MERCHANT_ID: '1',
      PAYFAST_MERCHANT_KEY: 'k',
      PAYFAST_SECURITY_PASSPHRASE: 'p',
    });
    assert.equal(config.sandbox, false);
    assert.equal(config.processUrl, 'https://www.payfast.co.za/eng/process');
  });
});

describe('PayFast checkout fields', () => {
  const base = {
    userId: '6f1c2c1e-0000-4000-8000-000000000001',
    email: 'buyer@domain.co.za',
    paymentId: 'MER-monthly-abc',
    amountZar: 53.012,
    billingDate: '2026-12-23',
    returnUrl: 'https://app/payment/success',
    cancelUrl: 'https://app/payment/cancel',
    notifyUrl: 'https://app/api/payfast/notify',
  };

  test('monthly is a recurring subscription signed in documented order', () => {
    const fields = buildPayFastFields(CONFIG, { ...base, planId: 'monthly' });
    assert.equal(fields.amount, '53.01');
    assert.equal(fields.subscription_type, '1');
    assert.equal(fields.frequency, '3');
    assert.equal(fields.cycles, '0');
    assert.equal(fields.recurring_amount, '53.01');
    assert.equal(fields.custom_str2, base.userId);
    const keys = Object.keys(fields);
    assert.ok(keys.indexOf('custom_str2') < keys.indexOf('subscription_type'));
    assert.equal(keys[keys.length - 1], 'signature');
    const { signature, ...unsigned } = fields;
    assert.equal(signature, generatePayFastSignature(unsigned, CONFIG.passphrase));
  });

  test('annual is a single payment with the buyer’s real email', () => {
    const fields = buildPayFastFields(CONFIG, { ...base, planId: 'annual', paymentId: 'MER-annual-abc' });
    assert.equal(fields.subscription_type, undefined);
    assert.equal(fields.email_address, base.email);
    assert.equal(fields.custom_str1, 'annual');
  });
});
