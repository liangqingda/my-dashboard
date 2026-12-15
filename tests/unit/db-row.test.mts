import assert from 'node:assert/strict';
import { it } from 'node:test';

import { assertSingleRow, whereClause } from '../../scripts/vite/db-mutate.ts';
import { clip } from '../../scripts/vite/db-pool.ts';
import { collectValues } from '../../src/pages/DatabasesPostgres/RowEditor/utils.ts';

const columns = ['title', 'body', 'extra'].map((name) => ({ name, type: 'text' }));

it('展示值截断，编辑只提交变化列，区分 NULL、空串和插入默认值', () => {
  const body = '正文'.repeat(1500);

  assert.notEqual(clip(body), body);
  assert.deepEqual(collectValues(columns, ['old', body, null], ['new', body, ''], [false, false, true]), { title: 'new' });
  assert.deepEqual(collectValues(columns, ['old', body, null], ['old', body, ''], [true]), { title: null, extra: '' });
  assert.deepEqual(collectValues(columns, undefined, ['', '', ''], [false, true]), { body: null });
});

it('定位必须完整匹配真实主键，保留原始值和参数顺序', () => {
  const keys = ['id', '__ctid', 'other'].map((name) => ({ name, primary: name !== 'other' }));
  const id = 'x'.repeat(2100);

  assert.deepEqual(whereClause(keys, JSON.stringify({ __ctid: '2', id }), 3), {
    params: [id, '2'],
    sql: '"id" = $3 and "__ctid" = $4',
  });

  for (const bad of [{}, { id }, { id, other: '2' }, { id, __ctid: null }, { id, __ctid: '2', other: '3' }]) {
    assert.throws(() => whereClause(keys, JSON.stringify(bad), 1), { code: 'EINVAL' });
  }

  assert.throws(() => whereClause([], '{"__ctid":"(0,1)"}', 1), { code: 'EINVAL' });
});

it('仅允许影响一行', () => {
  assertSingleRow(1);
  assert.throws(() => assertSingleRow(0), { code: 'ECONFLICT' });
  assert.throws(() => assertSingleRow(2), { code: 'ECONFLICT' });
});
