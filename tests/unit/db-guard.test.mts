import assert from 'node:assert/strict';
import { it } from 'node:test';

import { classifySql } from '../../server/databases/db-guard.ts';
import { splitStatements } from '../../server/databases/db-sql-lex.ts';

it('引号标识符中的 WHERE 不算过滤条件', () => {
  for (const sql of ['DELETE FROM t RETURNING "where"', 'UPDATE t SET x = 1 RETURNING "where"']) {
    assert.equal(classifySql(sql).requiresConfirm, true);
  }
});

it('SELECT 与 CTE 中带空格或引号的副作用函数需要管理档', () => {
  for (const sql of [
    'SELECT pg_terminate_backend (12345)',
    'WITH x AS (SELECT pg_terminate_backend (12345)) SELECT * FROM x',
    'SELECT pg_catalog."pg_cancel_backend" (12345)',
  ]) {
    assert.equal(classifySql(sql).kind, 'admin');
  }
  const mixed = classifySql('WITH x AS (DELETE FROM t RETURNING *) SELECT pg_cancel_backend(12345) FROM x');
  assert.equal(mixed.kind, 'admin');
  assert.equal(mixed.requiresConfirm, true);
});

it('EXPLAIN 按 ANALYZE 是否启用分类', () => {
  assert.equal(classifySql('EXPLAIN ANALYZE SELECT 1').kind, 'read');
  assert.equal(classifySql('EXPLAIN ANALYZE DELETE FROM t').requiresConfirm, true);
  assert.equal(classifySql('EXPLAIN (ANALYZE false) DELETE FROM t').kind, 'read');
  assert.equal(classifySql('EXPLAIN (ANALYZE true) DELETE FROM t').kind, 'write');
});

it('检测全表 UPDATE 时忽略子查询中的 WHERE', () => {
  const plan = classifySql('UPDATE users SET score = (SELECT max(score) FROM scores WHERE active)');
  assert.equal(plan.requiresConfirm, true);
  assert.equal(plan.confirmPhrase, 'users');
});

it('CTE 写操作必须使用非空确认短语', () => {
  const plan = classifySql('WITH gone AS (DELETE FROM users RETURNING *) SELECT * FROM gone');
  assert.equal(plan.requiresConfirm, true);
  assert.equal(plan.confirmPhrase, '确认 CTE 写操作');
});

it('裸执行语句不能与其他 SQL 混批', () => {
  assert.equal(classifySql('SELECT 1; VACUUM').bare, true);
  assert.equal(classifySql('SELECT 1; VACUUM').statements.length, 2);
});

it('美元引号前有 emoji 时仍按顶层分号切分', () => {
  assert.deepEqual(splitStatements('SELECT 😀, $tag$x;y$tag$; SELECT 2'), [
    'SELECT 😀, $tag$x;y$tag$',
    'SELECT 2',
  ]);
});

it('美元引号前有 emoji 时分类忽略引号内的关键字', () => {
  const plan = classifySql('SELECT 😀, $tag$DELETE FROM users$tag$');
  assert.equal(plan.kind, 'read');
});
