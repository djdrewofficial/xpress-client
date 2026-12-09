import assert from 'node:assert/strict';
import test from 'node:test';

import { isSixDigitCode, maskEmailHint, pickStaffMfaFactor } from './staffMfaVerifyLogic.ts';

test('pickStaffMfaFactor prefers totp, then phone, then email', () => {
  assert.equal(pickStaffMfaFactor({ totp: true, phone: true, email: true }), 'totp');
  assert.equal(pickStaffMfaFactor({ totp: false, phone: true, email: true }), 'phone');
  assert.equal(pickStaffMfaFactor({ totp: false, phone: false, email: true }), 'email');
  assert.equal(pickStaffMfaFactor({ totp: false, phone: false, email: false }), null);
});

test('maskEmailHint hides the local part', () => {
  assert.equal(maskEmailHint('Drew@XpressDJs.com'), 'd•••@xpressdjs.com');
  assert.equal(maskEmailHint(''), null);
  assert.equal(maskEmailHint('not-an-email'), null);
});

test('isSixDigitCode accepts only six digits', () => {
  assert.equal(isSixDigitCode('123456'), true);
  assert.equal(isSixDigitCode(' 123456 '), true);
  assert.equal(isSixDigitCode('12345'), false);
  assert.equal(isSixDigitCode('1234567'), false);
  assert.equal(isSixDigitCode('12a456'), false);
});
