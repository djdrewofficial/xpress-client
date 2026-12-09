import assert from 'node:assert/strict';
import test from 'node:test';

import { REMOVE_SERVICES, stripExpoAudioServices } from './withStripAudioServices.js';

test('adds tools:node remove stubs for expo-audio services', () => {
  const manifest = {
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
      application: [{ service: [{ $: { 'android:name': 'com.xpressentertainment.client.Keep' } }] }],
    },
  };
  const next = stripExpoAudioServices(manifest);
  const services = next.manifest.application[0].service;
  assert.equal(services[0].$['android:name'], 'com.xpressentertainment.client.Keep');
  for (const name of REMOVE_SERVICES) {
    const entry = services.find((s: { $: { 'android:name': string } }) => s.$['android:name'] === name);
    assert.ok(entry, name);
    assert.equal(entry.$['tools:node'], 'remove');
  }
  assert.equal(next.manifest.$['xmlns:tools'], 'http://schemas.android.com/tools');
});

test('marks already-present expo-audio services for removal', () => {
  const manifest = {
    manifest: {
      application: [
        {
          service: REMOVE_SERVICES.map((name) => ({ $: { 'android:name': name, 'android:foregroundServiceType': 'mediaPlayback' } })),
        },
      ],
    },
  };
  const next = stripExpoAudioServices(manifest);
  for (const service of next.manifest.application[0].service) {
    assert.equal(service.$['tools:node'], 'remove');
  }
});

test('app.json claims only the auth and join paths the app handles', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const app = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'app.json'), 'utf8'));
  const data = app.expo.android.intentFilters[0].data;
  assert.deepEqual(
    data.map((d: { path?: string; pathPrefix?: string }) => d.path ?? d.pathPrefix),
    ['/auth/reset', '/auth/confirm', '/j/'],
  );
  assert.ok(!data.some((d: { pathPrefix?: string }) => d.pathPrefix === '/auth'));
  const blocked: string[] = app.expo.android.blockedPermissions;
  for (const perm of [
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
    'android.permission.READ_EXTERNAL_STORAGE',
    'android.permission.WRITE_EXTERNAL_STORAGE',
  ]) {
    assert.ok(blocked.includes(perm), perm);
  }
});
