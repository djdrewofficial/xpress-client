import assert from 'node:assert/strict';
import test from 'node:test';

import { findPhotoboothSection } from './photoboothHome.ts';

test('findPhotoboothSection returns the live photobooth moment', () => {
  const booth = { id: 'b1', module: 'photobooth', title: 'Your Photo-booth Xperience' };
  const found = findPhotoboothSection([
    { id: 'a', module: null, title: 'Ceremony' },
    booth,
    { id: 'c', module: 'vendors', title: 'Vendor Team' },
  ]);
  assert.equal(found, booth);
});

test('findPhotoboothSection is null when the event has no booth section', () => {
  assert.equal(
    findPhotoboothSection([
      { id: 'a', module: null, title: 'Ceremony' },
      { id: 'c', module: 'vendors', title: 'Vendor Team' },
    ]),
    null,
  );
});
