import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');

test('authorizedFetch short-circuits mfa_required before a session refresh', () => {
  const source = fs.readFileSync(path.join(root, 'lib', 'api.ts'), 'utf8');
  assert.match(source, /detectMfaRequiredResponse/);
  assert.match(source, /notifyStaffMfaRequired/);
  assert.match(source, /mfa_required/);
});

test('the signed-in layout mounts StaffMfaRequiredHost', () => {
  const source = fs.readFileSync(path.join(root, 'app', '(app)', '_layout.tsx'), 'utf8');
  assert.match(source, /StaffMfaRequiredHost/);
  assert.doesNotMatch(source, /forceVisible/);
});

test('dev preview is gated and not auto-navigated', () => {
  const source = fs.readFileSync(path.join(root, 'app', 'dev', 'mfa-required.tsx'), 'utf8');
  assert.match(source, /forceVisible/);
  assert.match(source, /if \(!__DEV__\) return <Redirect/);
  assert.doesNotMatch(source, /router\.(push|replace).*mfa-required/);
});
