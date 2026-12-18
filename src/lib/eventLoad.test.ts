import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { countFailures, eventListFailed } from './eventLoad.ts';
import { joinFailureKey } from './joinFailure.ts';

test('only lookups that returned an error count as failures', () => {
  assert.equal(countFailures([{ error: null }, null, undefined, { error: { message: 'Failed to fetch' } }]), 1);
  assert.equal(countFailures([]), 0);
});

test('an empty list after a failed lookup is not "no events"', () => {
  assert.equal(eventListFailed(0, 1), true);
  assert.equal(eventListFailed(0, 0), false);
  assert.equal(eventListFailed(2, 3), false);
});

test('getMyEvents records every lookup and reports a failed load', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, 'planning.ts'), 'utf8');
  for (const name of ['primaryResult, linkedResult', 'guestResult', 'cardResult', 'membersResult']) {
    assert.match(source, new RegExp(`outcomes\\.push\\(${name}\\)`), name);
  }
  assert.match(source, /failed: eventListFailed\(out\.length, countFailures\(outcomes\)\)/);
});

test('EventProvider keeps the old list on a failed reload and exposes loadError', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, 'events.tsx'), 'utf8');
  assert.match(source, /if \(result\.failed\) \{\s*\/\/[^\n]*\n\s*setLoadError\(true\);\s*setLoading\(false\);\s*return;/);
  assert.match(source, /AppState\.addEventListener\('change'/);
});

test('EventProvider openEventById selects for staff and focuses for couples', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, 'events.tsx'), 'utf8');
  assert.match(source, /openEventById: \(id: string\) => Promise<boolean>/);
  assert.match(source, /accountType === 'staff'/);
  assert.match(source, /from\('events'\)/);
  assert.match(source, /fetchEventCard\(trimmed\)/);
  assert.match(source, /focusEvent\(trimmed\)/);
});

test('a join that got no response says so instead of "not set up"', () => {
  assert.equal(joinFailureKey(0, 'link'), 'joinEvent.network');
  assert.equal(joinFailureKey(0, 'code'), 'joinEvent.network');
  assert.equal(joinFailureKey(503, 'code'), 'joinEvent.setup');
  assert.equal(joinFailureKey(404, 'link'), 'joinEvent.badLink');
  assert.equal(joinFailureKey(410, 'code'), 'joinEvent.badCode');
  assert.equal(joinFailureKey(429, 'code'), 'joinEvent.rate');
  assert.equal(joinFailureKey(403, 'code'), 'joinEvent.forbidden');
  assert.equal(joinFailureKey(500, 'code'), 'joinEvent.generic');
});
