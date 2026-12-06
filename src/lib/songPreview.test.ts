import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cachedPreviewUrl,
  clearPreviewUrlCache,
  previewCacheKey,
  rememberKnownPreviewUrls,
  rememberPreviewUrl,
} from './songPreviewCache.ts';

test('previewCacheKey is case-insensitive and trims', () => {
  assert.equal(previewCacheKey('  Hello ', ' Adele '), previewCacheKey('hello', 'adele'));
  assert.equal(previewCacheKey('A', null), previewCacheKey('A', ''));
});

test('rememberPreviewUrl populates the cache for later taps', () => {
  clearPreviewUrlCache();
  rememberPreviewUrl('Dancing Queen', 'ABBA', 'https://example.com/dq.m4a');
  assert.equal(cachedPreviewUrl('dancing queen', 'abba'), 'https://example.com/dq.m4a');
  rememberPreviewUrl('Empty', 'X', null);
  assert.equal(cachedPreviewUrl('Empty', 'X'), null);
});

test('rememberKnownPreviewUrls stores known URLs without a network call', () => {
  clearPreviewUrlCache();
  rememberKnownPreviewUrls(
    [
      { title: 'One', artist: 'A', previewUrl: 'https://example.com/1.m4a' },
      { title: 'Two', artist: 'B', previewUrl: null },
    ],
    8,
  );
  assert.equal(cachedPreviewUrl('One', 'A'), 'https://example.com/1.m4a');
  assert.equal(cachedPreviewUrl('Two', 'B'), null);
});
