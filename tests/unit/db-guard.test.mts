import assert from 'node:assert/strict';
import { it } from 'node:test';

import { classifySql } from '../../scripts/server/databases/db-guard.ts';
import { splitStatements } from '../../scripts/server/databases/db-sql-lex.ts';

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
