import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MFA_REQUIRED_CODE,
  clearStaffMfaRequired,
  isMfaRequiredPayload,
  isMfaRequiredResponse,
  isReplayableRequest,
  noteMfaBlockedResponse,
  notifyStaffMfaRequired,
  peekMfaBlockedRequest,
  rememberMfaBlockedRequest,
  replayMfaBlockedRequest,
  resetStaffMfaGate,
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

const XOS_MFA_BODY = { error: 'Two-factor sign-in required', code: 'mfa_required' };

function mfa403(): Response {
  return new Response(JSON.stringify(XOS_MFA_BODY), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ok200(): Response {
  return new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
}

const SONGS = 'https://xos.example/api/mobile/planning/songs';
const PLAYLISTS = 'https://xos.example/api/mobile/events/e1/playlists';

test('simultaneous 403s raise one prompt and keep the last blocked call', async () => {
  resetStaffMfaGate();
  const seen: boolean[] = [];
  const unsub = subscribeStaffMfaRequired((value) => seen.push(value));
  const responses = [mfa403(), mfa403(), mfa403()];
  const results = await Promise.all([
    noteMfaBlockedResponse(`${PLAYLISTS}?a`, {}, responses[0]),
    noteMfaBlockedResponse(`${PLAYLISTS}?b`, {}, responses[1]),
    noteMfaBlockedResponse(`${PLAYLISTS}?c`, {}, responses[2]),
  ]);
  assert.deepEqual(results, [true, true, true]);
  assert.deepEqual(seen, [false, true]);
  assert.equal(peekMfaBlockedRequest()?.url, `${PLAYLISTS}?c`);
  // The caller can still read the body after the gate peeked at it.
  assert.deepEqual(await responses[0].json(), XOS_MFA_BODY);
  unsub();
  resetStaffMfaGate();
});

test('a plain Forbidden or the MFA email endpoint itself does not replace the blocked call', async () => {
  resetStaffMfaGate();
  const forbidden = new Response('{"error":"Forbidden"}', { status: 403 });
  assert.equal(await noteMfaBlockedResponse(SONGS, {}, forbidden), false);
  assert.equal(staffMfaIsRequired(), false);

  await noteMfaBlockedResponse(PLAYLISTS, {}, mfa403());
  await noteMfaBlockedResponse('https://xos.example/api/mobile/mfa/email', { method: 'POST' }, mfa403());
  assert.equal(peekMfaBlockedRequest()?.url, PLAYLISTS);
  resetStaffMfaGate();
});

test('only reads are replayable', () => {
  assert.equal(isReplayableRequest({}), true);
  assert.equal(isReplayableRequest({ method: 'get' }), true);
  assert.equal(isReplayableRequest({ method: 'HEAD' }), true);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(isReplayableRequest({ method }), false);
});

test('after verify a blocked read is retried exactly once and the gate clears', async () => {
  resetStaffMfaGate();
  await noteMfaBlockedResponse(PLAYLISTS, { headers: { Accept: 'application/json' } }, mfa403());
  const calls: { url: string; init: RequestInit }[] = [];
  const result = await replayMfaBlockedRequest(async (url, init) => {
    calls.push({ url, init });
    return ok200();
  });
  assert.equal(result, 'ok');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, PLAYLISTS);
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(staffMfaIsRequired(), false);
  assert.equal(peekMfaBlockedRequest(), null);
  // Nothing left to replay: a second verify does not fetch again.
  assert.equal(await replayMfaBlockedRequest(async () => assert.fail('no second fetch')), 'no_pending');
});

test('a blocked mutation is never replayed behind the screen', async () => {
  resetStaffMfaGate();
  await noteMfaBlockedResponse(SONGS, { method: 'POST', body: '{"action":"add"}' }, mfa403());
  const result = await replayMfaBlockedRequest(async () => assert.fail('mutation must not be replayed'));
  assert.equal(result, 'not_replayed');
  assert.equal(staffMfaIsRequired(), false);
  assert.equal(peekMfaBlockedRequest(), null);
});

test('still mfa_required after verify keeps the prompt up without closing it', async () => {
  resetStaffMfaGate();
  await noteMfaBlockedResponse(PLAYLISTS, {}, mfa403());
  const seen: boolean[] = [];
  const unsub = subscribeStaffMfaRequired((value) => seen.push(value));
  const result = await replayMfaBlockedRequest(async () => mfa403());
  assert.equal(result, 'still_required');
  assert.deepEqual(seen, [true]);
  unsub();
  resetStaffMfaGate();
});

test('a network failure or hang on the retry does not trap the prompt', async () => {
  resetStaffMfaGate();
  await noteMfaBlockedResponse(PLAYLISTS, {}, mfa403());
  assert.equal(await replayMfaBlockedRequest(async () => { throw new TypeError('Network request failed'); }), 'ok');
  assert.equal(staffMfaIsRequired(), false);

  await noteMfaBlockedResponse(PLAYLISTS, {}, mfa403());
  const hang = (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });
  assert.equal(await replayMfaBlockedRequest(hang, 10), 'ok');
  assert.equal(staffMfaIsRequired(), false);
});

test('reset drops both the gate and the blocked call', async () => {
  await noteMfaBlockedResponse(SONGS, { method: 'POST' }, mfa403());
  assert.equal(staffMfaIsRequired(), true);
  resetStaffMfaGate();
  assert.equal(staffMfaIsRequired(), false);
  assert.equal(peekMfaBlockedRequest(), null);
});
