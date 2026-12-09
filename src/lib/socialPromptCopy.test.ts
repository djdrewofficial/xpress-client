import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

test('the social prompt shows only translated copy', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'components', 'SocialPrompt.tsx'), 'utf8');
  const i18n = fs.readFileSync(path.join(import.meta.dirname, 'i18n.tsx'), 'utf8');
  for (const english of ["Let&apos;s connect", 'Follow along', 'Follow on Instagram', 'Follow on TikTok', '>Done<', 'yourhandle']) {
    assert.ok(!source.includes(english), english);
  }
  const keys = [...source.matchAll(/t\('(social\.[\w]+)'\)/g)].map((m) => m[1]);
  assert.ok(keys.length >= 8);
  for (const key of new Set(keys)) {
    assert.equal(i18n.split(`'${key}':`).length - 1, 2, `${key} needs an English and a Spanish entry`);
  }
});
