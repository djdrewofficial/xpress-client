import assert from 'node:assert/strict';
import test from 'node:test';

import { claimPreview, releasePreview, resetPreviewCoordinatorForTests } from './previewCoordinator.ts';

test('a new claim stops the previous owner', () => {
  resetPreviewCoordinatorForTests();
  const stops: string[] = [];
  const a = claimPreview(() => stops.push('a'));
  const b = claimPreview(() => stops.push('b'));
  assert.deepEqual(stops, ['a']);
  releasePreview(a);
  // a is no longer owner; releasing it is a no-op.
  claimPreview(() => stops.push('c'));
  assert.deepEqual(stops, ['a', 'b']);
  releasePreview(b);
});
