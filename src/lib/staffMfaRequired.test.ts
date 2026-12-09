import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MFA_REQUIRED_CODE,
  clearStaffMfaRequired,
  isMfaRequiredPayload,
  isMfaRequiredResponse,
  notifyStaffMfaRequired,
  peekMfaBlockedRequest,
  rememberMfaBlockedRequest,
  staffMfaIsRequired,
  subscribeStaffMfaRequired,
  takeMfaBlockedRequest,
} from './staffMfaRequired.ts';

test('detects XOS mfa_required payload by code only', () => {
  assert.equal(isMfaRequiredPayload({ code: MFA_REQUIRED_CODE, error: 'Two-factor sign-in required' }), true);
  assert.equal(isMfaRequiredPayload({ code: 'mfa_required' }), true);
  assert.equal(isMfaRequiredPayload({ error: 'Two-factor sign-in required' }), false);
  assert.equal(isMfaRequiredPayload({ code: 'forbidden' }), false);
  assert.equal(isMfaRequiredPayload(null), false);
  assert.equal(isMfaRequiredPayload('mfa_required'), false);
});

test('only 401/403 with the code count as MFA required', () => {
  const body = { code: 'mfa_required', error: 'Two-factor sign-in required' };
  assert.equal(isMfaRequiredResponse(403, body), true);
  assert.equal(isMfaRequiredResponse(401, body), true);
  assert.equal(isMfaRequiredResponse(403, { error: 'Forbidden' }), false);
  assert.equal(isMfaRequiredResponse(500, body), false);
  assert.equal(isMfaRequiredResponse(200, body), false);
});

test('notify and clear update subscribers without signing anyone out', () => {
  clearStaffMfaRequired();
  const seen: boolean[] = [];
  const unsub = subscribeStaffMfaRequired((value) => seen.push(value));
  assert.deepEqual(seen, [false]);
  assert.equal(staffMfaIsRequired(), false);

  notifyStaffMfaRequired();
  notifyStaffMfaRequired(); // idempotent
  assert.equal(staffMfaIsRequired(), true);
  assert.deepEqual(seen, [false, true]);

  clearStaffMfaRequired();
  assert.equal(staffMfaIsRequired(), false);
  assert.deepEqual(seen, [false, true, false]);
  unsub();
});

test('remembers one blocked request for a single post-verify retry', () => {
  takeMfaBlockedRequest();
  rememberMfaBlockedRequest('https://xos.example/api/mobile/planning/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'add' }),
    signal: AbortSignal.timeout(1),
  });
  const peeked = peekMfaBlockedRequest();
  assert.equal(peeked?.url, 'https://xos.example/api/mobile/planning/songs');
  assert.equal((peeked?.init as { signal?: unknown }).signal, undefined);
  const taken = takeMfaBlockedRequest();
  assert.equal(taken?.url, 'https://xos.example/api/mobile/planning/songs');
  assert.equal(takeMfaBlockedRequest(), null);
});
