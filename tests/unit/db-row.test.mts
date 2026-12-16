import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { PoolClient, Query } from 'pg';

import { cachedPageValue, invalidatePages } from '../../scripts/server/databases/db-cache.ts';
import { assertSingleRow, whereClause } from '../../scripts/server/databases/db-mutate.ts';
import { clip, queryDisplay } from '../../scripts/server/databases/db-pool.ts';
import { rowOrder } from '../../scripts/server/databases/db-rows.ts';
import { deletionOf } from '../../src/pages/DatabasesPostgres/DataTab/utils.ts';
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

it('确认期间刷新列表仍删除原行，未定位的行不生成确认目标', () => {
  const page = { columns, rowIds: ['A', 'B'], rows: [['first'], ['second']] };
  const selected = deletionOf(page, 0);

  page.rows.reverse();
  page.rowIds.reverse();
  assert.equal(selected?.rowId, 'A');
  assert.deepEqual(selected?.cells, ['first']);
  assert.equal(deletionOf(page, 2), null);
});

it('同值排序补齐复合主键，分区物理位置带关系标识，普通视图不使用系统列', () => {
  const keys = ['a', 'b'].map((name) => ({ kind: 'r', name, primary: true }));

  assert.equal(rowOrder(keys), ' order by "a" ASC, "b" ASC');
  assert.equal(rowOrder(keys, { column: 'b', direction: 'desc' }), ' order by "b" DESC nulls last, "a" ASC');
  assert.equal(rowOrder(keys, { column: 'x', direction: 'asc' }), ' order by "x" ASC nulls last, "a" ASC, "b" ASC');
  assert.equal(rowOrder([{ name: 'x', kind: 'p', primary: false }]), ' order by tableoid ASC, ctid ASC');
  assert.equal(rowOrder([{ name: 'x', kind: 'v', primary: false }]), '');
});

const display = (rows: unknown[][]) => {
  const fields = [23, 25].map((dataTypeID) => ({ name: 'id', dataTypeID }));
  const client = {
    query(query: Query) {
      for (const row of rows) {
        query.emit('row', row);
      }

      query.emit('end', { command: 'SELECT', fields, rowCount: rows.length });
    },
  };

  return queryDisplay(client as unknown as PoolClient, 'select', new Map(), Date.now());
};

it('查询按位置保留同名列和 NULL', async () => {
  const rows = [[1, 'two'], [2, null]];
  const { result } = await display(rows);

  assert.deepEqual(result.rows, rows);
  assert.deepEqual(result.columns.map((column) => column.name), ['id', 'id']);
  assert.equal(result.truncated, false);
});

it('逐行保留前 500 行，限制二进制展示长度，保留完整行数', async () => {
  const rows = Array.from({ length: 500 }, (_, i) => [i, Buffer.alloc(2000)]);

  assert.equal((await display(rows)).result.truncated, false);
  const { affected, result } = await display([...rows, [500, null]]);

  assert.equal(affected, 501);
  assert.equal(result.rowCount, 501);
  assert.equal(result.truncated, true);
  assert.equal(result.rows.length, 500);
  assert.match(String(result.rows[0]?.[1]), /共 2000 字节/);
});

it('相同条件并发只查一次，筛选、数据库、手动失效和过期独立处理', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  invalidatePages();
  t.after(() => invalidatePages());
  let calls = 0;
  const load = (db: string, filter = '') =>
    cachedPageValue(db, ['count', 'table', filter], async () => ++calls);

  assert.deepEqual(await Promise.all([load('a'), load('a')]), [1, 1]);
  assert.equal(await load('b'), 2);
  assert.equal(await load('a', 'other'), 3);
  invalidatePages('a');
  assert.equal(await load('b'), 2);
  assert.equal(await load('a'), 4);
  t.mock.timers.tick(15_001);
  assert.equal(await load('a'), 5);
});

it('失败不缓存，失效前的旧请求失败不会删除新结果', async () => {
  const key = ['columns', 'test'];
  const read = (value: number) => cachedPageValue('test', key, async () => value);
  const fail = () => cachedPageValue('test', key, async () => {
    throw new Error('failed');
  });

  await assert.rejects(fail());
  const pending = fail();

  invalidatePages('test');
  assert.equal(await read(1), 1);
  await assert.rejects(pending);
  assert.equal(await read(2), 1);
  invalidatePages('test');
});
