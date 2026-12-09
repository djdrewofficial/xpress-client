import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { needsMediaLibraryPermissionRequest } from './mediaLibraryAccess.ts';

test('only iOS asks for the media library permission', () => {
  assert.equal(needsMediaLibraryPermissionRequest('ios'), true);
  assert.equal(needsMediaLibraryPermissionRequest('android'), false);
  assert.equal(needsMediaLibraryPermissionRequest('web'), false);
});

test('cover and planner gallery picks skip the Android permission request', () => {
  for (const file of ['coverPhoto.ts', 'eventFiles.ts']) {
    const source = fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');
    assert.match(source, /needsMediaLibraryPermissionRequest\(Platform\.OS\)/, file);
  }
});
