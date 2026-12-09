import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_COMPANY, pickTeamPerson } from './teamContact.ts';

const labels = { teamFallback: 'Your planning team', djFallback: 'DJ' };

test('a denied staff read falls back to the company', () => {
  assert.deepEqual(pickTeamPerson({ rows: null, denied: true, companyName: 'Xpress DJs', ...labels }), {
    name: 'Xpress DJs',
    detail: 'Your planning team',
  });
});

test('an empty read or no company name still gives a usable card', () => {
  assert.deepEqual(pickTeamPerson({ rows: [], denied: false, companyName: '  ', ...labels }), {
    name: DEFAULT_COMPANY,
    detail: 'Your planning team',
  });
});

test('rows whose employee join was denied are treated as no staff', () => {
  const rows = [{ role: 'DJ', employee: null }, { role: 'MC', employee: [] }];
  assert.equal(pickTeamPerson({ rows, denied: false, companyName: 'Xpress', ...labels }).name, 'Xpress');
});

test('the DJ or MC is preferred over other staff', () => {
  const rows = [
    { role: 'Lighting', employee: { first_name: 'Sam', last_name: 'Lee' } },
    { role: 'Lead DJ', employee: [{ first_name: 'Ana', last_name: 'Ruiz' }] },
  ];
  assert.deepEqual(pickTeamPerson({ rows, denied: false, companyName: 'Xpress', ...labels }), {
    name: 'Ana Ruiz',
    detail: 'Lead DJ · Xpress',
  });
});

test('a missing role uses the translated DJ label', () => {
  const rows = [{ role: null, employee: { first_name: 'Ana', last_name: null } }];
  assert.deepEqual(pickTeamPerson({ rows, denied: false, companyName: 'Xpress', teamFallback: 'x', djFallback: 'DJ asignado' }), {
    name: 'Ana',
    detail: 'DJ asignado · Xpress',
  });
});
