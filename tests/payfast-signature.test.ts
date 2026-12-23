import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  generatePayFastSignature,
  parsePayFastParams,
  pfEncode,
  verifyPayFastSignature,
} from '../app/lib/payfast';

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

  test('rejects malformed signatures', () => {
    assert.equal(verifyPayFastSignature({ merchant_id: '100', signature: 'invalid' }, 'salt'), false);
  });
});
