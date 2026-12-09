import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  columnList,
  EVENT_ACCOUNT_COLUMNS,
  EVENT_COLUMNS_NEVER_READ,
  EVENT_PRICE_COLUMNS,
} from './accountColumns.ts';

const accountSource = fs.readFileSync(path.join(import.meta.dirname, 'account.ts'), 'utf8');

test('My Event names its event columns instead of selecting *', () => {
  for (const select of [EVENT_ACCOUNT_COLUMNS, EVENT_PRICE_COLUMNS]) {
    assert.ok(!select.includes('*'), select);
    assert.ok(columnList(select).length > 0);
  }
  assert.doesNotMatch(accountSource, /select\(\s*['"`]\*['"`]\s*\)/);
  assert.match(accountSource, /from\('events'\)\.select\(EVENT_ACCOUNT_COLUMNS\)/);
  assert.match(accountSource, /from\('events'\)\.select\(EVENT_PRICE_COLUMNS\)/);
});

test('staff-only and payment-processor columns are never requested', () => {
  const requested = [...columnList(EVENT_ACCOUNT_COLUMNS), ...columnList(EVENT_PRICE_COLUMNS)];
  for (const column of EVENT_COLUMNS_NEVER_READ) {
    assert.ok(!requested.includes(column), column);
    assert.ok(!requested.some((name) => name.startsWith('autopay_')), column);
  }
});

test('the visibility read carries no money, so hidden-financials events never download prices', () => {
  const base = columnList(EVENT_ACCOUNT_COLUMNS);
  assert.deepEqual(base, ['id', 'event_type_id', 'hide_financials', 'package_id']);
  for (const column of columnList(EVENT_PRICE_COLUMNS)) assert.ok(!base.includes(column), column);
});

test('the price read is gated on financialsVisible', () => {
  assert.match(accountSource, /const prices = financialsVisible\s*\?/);
});
