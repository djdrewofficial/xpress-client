import assert from 'node:assert/strict';
import test from 'node:test';

import { frameFor } from './frame.ts';
import { boothCardWidth } from './photoboothLayout.ts';

test('iPhone 15 width with MomentBody 20pt padding fits two backdrop columns', () => {
  const windowW = 393;
  const frame = frameFor(windowW);
  const padded = windowW - frame.horizontalPadding * 2; // 353
  const cardW = boothCardWidth(padded, frame.columns);
  assert.equal(frame.columns, 2);
  assert.equal(cardW, 171);
  // Two cards + one gap must not exceed the padded content width.
  assert.ok(cardW * 2 + 10 <= padded);
});

test('old Space.lg*2 estimate overflows iPhone 15 padded content (the bug)', () => {
  const windowW = 393;
  const padded = windowW - 40; // MomentBody
  const buggy = Math.floor((windowW - 16 * 2 - 10) / 2); // prior Space.lg*2 math
  assert.ok(buggy * 2 + 10 > padded);
});

test('measured grid width always packs columns without overflow', () => {
  assert.equal(boothCardWidth(353, 2, 10), 171);
  assert.equal(boothCardWidth(320, 2, 10), 155);
  assert.equal(boothCardWidth(0, 2), 0);
});
