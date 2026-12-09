import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');

test('authorizedFetch short-circuits mfa_required before a session refresh', () => {
  const source = fs.readFileSync(path.join(root, 'lib', 'api.ts'), 'utf8');
  // The MFA check runs on the first response, before the 401 refresh branch.
  const gate = source.indexOf('noteMfaBlockedResponse(url, init, first)');
  const refresh = source.indexOf('refreshAfterUnauthorized();', gate);
  assert.ok(gate > 0 && refresh > gate);
  assert.match(source, /replayMfaBlockedRequest\(authorizedFetch\)/);
  assert.doesNotMatch(source.slice(gate, refresh), /signOut/);
});

test('the signed-in layout mounts StaffMfaRequiredHost', () => {
  const source = fs.readFileSync(path.join(root, 'app', '(app)', '_layout.tsx'), 'utf8');
  assert.match(source, /StaffMfaRequiredHost/);
  assert.doesNotMatch(source, /forceVisible/);
});

test('host verifies the app session and does not open browser two-factor', () => {
  const source = fs.readFileSync(path.join(root, 'components', 'StaffMfaRequiredHost.tsx'), 'utf8');
  assert.match(source, /verifyStaffTotp/);
  assert.match(source, /verifyStaffEmailMfaCode/);
  assert.match(source, /retryAfterStaffMfa/);
  assert.doesNotMatch(source, /Linking\.openURL/);
  assert.doesNotMatch(source, /staffMfaWebUrl/);
  assert.doesNotMatch(source, /openXos/);
});

test('host drops the gate on mount, unmount and dismiss so it never carries to the next login', () => {
  const source = fs.readFileSync(path.join(root, 'components', 'StaffMfaRequiredHost.tsx'), 'utf8');
  assert.ok((source.match(/resetStaffMfaGate\(\)/g) ?? []).length >= 3);
  assert.doesNotMatch(source, /clearStaffMfaRequired/);
  assert.doesNotMatch(source, /signOut/);
});

test('staff MFA code never logs tokens or codes', () => {
  for (const file of ['lib/staffMfaRequired.ts', 'lib/staffMfaVerify.ts', 'components/StaffMfaRequiredHost.tsx', 'app/dev/mfa-required.tsx']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, file), 'utf8'), /console\./, file);
  }
});

test('dev preview is gated and not auto-navigated', () => {
  const source = fs.readFileSync(path.join(root, 'app', 'dev', 'mfa-required.tsx'), 'utf8');
  assert.match(source, /forceVisible/);
  assert.match(source, /forceCapability/);
  assert.match(source, /if \(!__DEV__\) return <Redirect/);
  // setLocale persists; it must not run from a release deep link.
  assert.match(source, /if \(__DEV__\) setLocale\(/);
  assert.doesNotMatch(source, /useDevLocale/);
  assert.doesNotMatch(source, /router\.(push|replace).*mfa-required/);
});

test('email MFA uses the existing Bearer endpoint that records staff_mfa_sessions', () => {
  const source = fs.readFileSync(path.join(root, 'lib', 'staffMfaVerify.ts'), 'utf8');
  assert.match(source, /\/api\/mobile\/mfa\/email/);
  assert.match(source, /action: 'send'/);
  assert.match(source, /action: 'verify'/);
});
