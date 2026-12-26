import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGE_ORDER, isOldAppLaunch, nextPage, previousPage } from '../lib/page-order';
import { cleanCode, emailDomain, isCompleteCode, parsePending } from '../lib/sign-in-code';

test('Next visits every page once and ends at home', () => {
  const seen = [];
  let page = nextPage('/');
  while (page !== '/' && seen.length < 10) {
    seen.push(page);
    page = nextPage(page);
  }
  assert.deepEqual(seen, PAGE_ORDER.slice(1));
});

test('Back undoes Next', () => {
  for (const page of PAGE_ORDER.slice(0, -1)) assert.equal(previousPage(nextPage(page)), page);
  assert.equal(previousPage('/'), '/');
});

test('the installed app starts on the home page', () => {
  assert.equal(JSON.parse(readFileSync('public/manifest.json', 'utf8')).start_url, '/');
});

test('only a plain old app launch is sent home', () => {
  assert.equal(isOldAppLaunch('?view=mercedonius', ''), true);
  assert.equal(isOldAppLaunch('', ''), false);
  assert.equal(isOldAppLaunch('?view=mercedonius&date=2027-01-01&openDate=1', ''), false);
  assert.equal(isOldAppLaunch('?view=mercedonius', '#access_token=x'), false);
});

test('sign-in codes accept pasted spaces and dashes', () => {
  assert.equal(cleanCode(' 123 - 456 '), '123456');
  assert.equal(isCompleteCode('12345'), false);
  assert.equal(isCompleteCode('123456'), true);
  assert.equal(isCompleteCode('12345678'), true);
});

test('a waiting sign-in is remembered for an hour', () => {
  const raw = JSON.stringify({ email: 'a@b.co', at: 1000 });
  assert.equal(parsePending(raw, 1000 + 59 * 60_000), 'a@b.co');
  assert.equal(parsePending(raw, 1000 + 61 * 60_000), null);
  assert.equal(parsePending('not json', 0), null);
  assert.equal(parsePending(null, 0), null);
});

test('email domain', () => {
  assert.equal(emailDomain(' Someone@Hotmail.com '), 'hotmail.com');
});
