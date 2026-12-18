import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('sign-out deletes this device token and does not deactivate every device', () => {
  const store = fs.readFileSync(path.join(import.meta.dirname, 'pushTokenStore.ts'), 'utf8');
  const notifs = fs.readFileSync(path.join(import.meta.dirname, 'appNotifications.ts'), 'utf8');
  const prefs = fs.readFileSync(
    path.join(import.meta.dirname, '..', 'components', 'notifications', 'NotificationPrefsSetting.tsx'),
    'utf8',
  );
  assert.match(store, /deletePushToken/);
  const teardown = store.slice(
    store.indexOf('export async function teardownPushRegistration'),
    store.indexOf('export async function deactivateAllPushForUser'),
  );
  assert.match(teardown, /deletePushToken\(token\)/);
  assert.doesNotMatch(teardown, /unregisterAllPushTokensForUser/);
  assert.match(notifs, /\.delete\(\)\.eq\('expo_push_token'/);
  assert.match(prefs, /deactivateAllPushForUser/);
});

test('PushRegistration focuses the push eventId, queues cold taps, and clears last response', () => {
  const source = fs.readFileSync(
    path.join(import.meta.dirname, '..', 'components', 'notifications', 'PushRegistration.tsx'),
    'utf8',
  );
  assert.match(source, /openEventByIdRef\.current\(eid\)/);
  assert.match(source, /focusEventRef\.current\(eid\)/);
  assert.match(source, /clearLastNotificationResponseAsync/);
  assert.match(source, /pushTapAlreadyHandled/);
  assert.match(source, /screenHref\(/);
  assert.match(source, /pendingRef/);
  assert.match(source, /accountType === 'staff'/);
  assert.match(source, /PLANNER_HREF/);
  // Staff register push even with no selected event.
  assert.match(source, /!eventId && !isStaff/);
  // Must not append a second ?eventId= onto an href that already has one.
  assert.doesNotMatch(source, /\$\{eid\}` as never\)/);
  assert.doesNotMatch(source, /`\?eventId=\$\{encodeURIComponent\(eventIdRef/);
});

test('a tap queued while events load is replayed past the dedupe check', () => {
  const source = fs.readFileSync(
    path.join(import.meta.dirname, '..', 'components', 'notifications', 'PushRegistration.tsx'),
    'utf8',
  );
  const flush = source.slice(source.indexOf('const flushPending'), source.indexOf('let responseSub'));
  assert.match(flush, /routePushData\(pending\.data, pending\.responseId\)/);
  assert.doesNotMatch(flush, /openFromPushData/);
  const route = source.slice(source.indexOf('const routePushData'), source.indexOf('const openFromUrl'));
  assert.doesNotMatch(route, /pushTapAlreadyHandled/);
});

test('sign-out clears a pending join link and Google sign-in', () => {
  const auth = fs.readFileSync(path.join(import.meta.dirname, 'auth.tsx'), 'utf8');
  assert.match(auth, /clearPendingLink/);
  assert.match(auth, /GoogleSignin\.signOut/);
});
