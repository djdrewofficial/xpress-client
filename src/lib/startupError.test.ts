import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { localeFromTag, startupErrorCopy, startupErrorDetails } from './startupError.ts';

test('release builds never show the raw error or stack', () => {
  const error = new Error('relation "events" does not exist at https://example.supabase.co');
  assert.equal(startupErrorDetails(error, false), null);
  const dev = startupErrorDetails(error, true);
  assert.ok(dev?.includes('relation "events" does not exist'));
});

test('the error screen follows the device language', () => {
  assert.equal(localeFromTag('es-MX'), 'es');
  assert.equal(localeFromTag('es'), 'es');
  assert.equal(localeFromTag('en-US'), 'en');
  assert.equal(localeFromTag('fr-FR'), 'en');
  assert.equal(localeFromTag(undefined), 'en');
  assert.equal(startupErrorCopy('es').retry, 'Intentar de nuevo');
  assert.equal(startupErrorCopy('en').title, 'Something went wrong');
});

test('the root layout renders details only through the dev gate', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'app', '_layout.tsx'), 'utf8');
  assert.match(source, /startupErrorDetails\(error, __DEV__\)/);
  assert.doesNotMatch(source, /e\?\.stack/);
  assert.doesNotMatch(source, />Startup error</);
});
