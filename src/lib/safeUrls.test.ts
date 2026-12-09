import assert from 'node:assert/strict';
import test from 'node:test';

import { safeExternalUrl, toSafeMediaUrl } from './safeUrls.ts';

test('safeExternalUrl allows http(s), mailto, tel, sms and blocks the rest', () => {
  assert.equal(safeExternalUrl('https://xos.xpressdjs.com/book'), 'https://xos.xpressdjs.com/book');
  assert.equal(safeExternalUrl('http://example.com/x'), 'http://example.com/x');
  assert.ok(safeExternalUrl('mailto:a@b.com')?.startsWith('mailto:'));
  assert.ok(safeExternalUrl('tel:+15551212')?.startsWith('tel:'));
  assert.ok(safeExternalUrl('sms:+15551212')?.startsWith('sms:'));
  assert.equal(safeExternalUrl('javascript:alert(1)'), null);
  assert.equal(safeExternalUrl('file:///etc/passwd'), null);
  assert.equal(safeExternalUrl('data:text/html,hi'), null);
  assert.equal(safeExternalUrl('intent://scan/#Intent;end'), null);
  assert.equal(safeExternalUrl(''), null);
  assert.equal(safeExternalUrl(null), null);
});

test('toSafeMediaUrl keeps https, upgrades http, rejects other schemes', () => {
  assert.equal(toSafeMediaUrl('https://cdn.example.com/a.mp3'), 'https://cdn.example.com/a.mp3');
  assert.equal(toSafeMediaUrl('http://cdn.example.com/a.mp3'), 'https://cdn.example.com/a.mp3');
  assert.equal(toSafeMediaUrl('javascript:alert(1)'), null);
  assert.equal(toSafeMediaUrl('file:///tmp/x'), null);
  assert.equal(toSafeMediaUrl(''), null);
});
