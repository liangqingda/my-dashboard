/**
 * 按行改数据：表格里改一格、插一行、删一行都从这里落。
 *
 * 三条硬约束：
 * 1. 只接受普通表（`relkind in ('r','p')`），视图 / 物化视图不给改；
 * 2. 改删必须使用完整主键，提交前核对影响行数；
 * 3. 列名只从目录里取，值一律走参数占位符，拼接的只有已经转义过的标识符。
 */

import type { PoolClient } from 'pg';

import { appendLog } from './db-backup.ts';
import { modeAllows } from './db-execute.ts';
import type { DbMode } from './db-execute.ts';
import { withWriteClient } from './db-pool.ts';
import { quoteIdent, readRowColumns, readTextRows } from './db-rows.ts';
import { isObject } from './is-object.ts';
import { withCode } from './http-error.ts';

/** 一次行级写入的结果 */
export type DbMutationResult = {
  /** 影响行数 */
  affected: number;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 实际执行的语句（已把参数换回字面量，只用于展示） */
  statement: string;
};

/** 写入与编辑详情使用同一份目录信息。 */
const readWritableColumns = async (database: string, schema: string, table: string) => {
  const rows = await readRowColumns(database, schema, table);

  if (rows[0]?.kind !== 'r' && rows[0]?.kind !== 'p') {
    throw withCode('只有普通表能改数据：视图与物化视图请在 SQL 台里操作', 'EINVAL');
  }

  return rows;
};

/** 档位闸：写行至少要到「编辑」 */
const assertEditable = (mode: DbMode): void => {
  if (!modeAllows(mode, 'write')) {
    throw withCode('先把档位切到「编辑」再改数据', 'EMODE');
  }
};

/** 只按目录里的完整主键生成条件，客户端不能指定其他定位列。 */
export const whereClause = (
  columns: readonly { name: string; primary: boolean }[],
  rowId: string,
  offset: number,
): { sql: string; params: string[] } => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rowId);
  } catch {
    throw withCode('行标识不合法', 'EINVAL');
  }

  const keys = columns.filter((column) => column.primary);

  if (!isObject(parsed) || !keys.length || Object.keys(parsed).length !== keys.length) {
    throw withCode('需要完整主键才能定位一行', 'EINVAL');
  }

  const params = keys.map(({ name }) => {
    const value = parsed[name];

    if (!Object.hasOwn(parsed, name) || typeof value !== 'string') {
      throw withCode('主键列缺失或值不合法', 'EINVAL');
    }

    return value;
  });
  const sql = keys.map(({ name }, index) => `${quoteIdent(name)} = $${offset + index}`).join(' and ');

  return { params, sql };
};

/** 在事务提交前调用，异常由 withWriteClient 回滚。 */
export const assertSingleRow = (count: number): void => {
  if (count !== 1) {
    throw withCode(`匹配到 ${count} 行，无法定位唯一记录，请刷新后重试`, 'ECONFLICT');
  }
};

/** 编辑时按主键取未裁剪的值，按列名返回，避免列顺序变化导致错位。 */
export const readEditRow = async (
  database: string, schema: string, table: string, rowId: string, mode: DbMode,
) => {
  assertEditable(mode);

  const columns = await readWritableColumns(database, schema, table);
  const where = whereClause(columns, rowId, 1);
  const fields = columns.map(({ name }) => quoteIdent(name)).join(', ');
  const rows = await readTextRows(
    database,
    `select ${fields} from ${quoteIdent(schema)}.${quoteIdent(table)} where ${where.sql} limit 2`,
    where.params,
  );

  assertSingleRow(rows.length);

  return Object.fromEntries(columns.map(({ name }, index) => [name, rows[0]?.[index]]));
};

/** 展示用的语句：把参数换回字面量，仅供读，不复用去执行 */
const displaySql = (sql: string, params: unknown[]): string => {
  let index = 0;

  return sql.replace(/\$\d+/gu, () => {
    const value = params[index];
    index += 1;

    if (value === null || value === undefined) {
      return 'NULL';
    }

    return `'${String(value).replace(/'/gu, "''")}'`;
  });
};

/** 跑一条写语句并记日志 */
const runMutation = async (
  database: string,
  sql: string,
  params: unknown[],
  mode: DbMode,
  describe: string,
): Promise<DbMutationResult> => {
  const started = Date.now();
  let affected = 0;
  let failure: unknown = null;

  try {
    await withWriteClient(database, async (client: PoolClient) => {
      const result = await client.query({ text: sql, values: params });

      affected = result.rowCount ?? 0;
      assertSingleRow(affected);
    });
  } catch (error) {
    failure = error;
  }

  const durationMs = Date.now() - started;

  try {
    await appendLog({
      affected,
      at: new Date().toISOString(),
      command: describe,
      database,
      durationMs,
      kind: 'write',
      message: failure instanceof Error ? failure.message : '',
      mode,
      ok: failure === null,
      snapshot: '',
      sql: displaySql(sql, params),
    });
  } catch {
    // 日志写失败不影响结果：行已经改了，不能因为记不上就报失败
  }

  if (failure) {
    throw failure;
  }

  return { affected, durationMs, statement: displaySql(sql, params) };
};

/**
 * 插一行。
 *
 * @param database 库
 * @param schema schema
 * @param table 表
 * @param values 列值；`null` 写 NULL，空对象写 `default values`
 * @param mode 档位
 * @returns 影响行数与耗时
 */
export const insertRow = async (
  database: string,
  schema: string,
  table: string,
  values: Record<string, string | null>,
  mode: DbMode,
): Promise<DbMutationResult> => {
  assertEditable(mode);

  const columns = await readWritableColumns(database, schema, table);
  const known = new Set(columns.map((column) => column.name));
  const entries = Object.entries(values);

  for (const [name] of entries) {
    if (!known.has(name)) {
      throw withCode(`表里没有列 ${name}`, 'EINVAL');
    }
  }

  const target = `${quoteIdent(schema)}.${quoteIdent(table)}`;
  const sql =
    entries.length === 0
      ? `insert into ${target} default values`
      : `insert into ${target} (${entries.map(([name]) => quoteIdent(name)).join(', ')}) values (${entries
          .map((_, index) => `$${index + 1}`)
          .join(', ')})`;

  return runMutation(
    database,
    sql,
    entries.map(([, value]) => value),
    mode,
    `INSERT ${schema}.${table}`,
  );
};

/**
 * 改一行：按行标识定位，只改传进来的列。
 *
 * @param database 库
 * @param schema schema
 * @param table 表
 * @param rowId 行标识（服务端下发的 JSON）
 * @param values 要改的列
 * @param mode 档位
 * @returns 影响行数与耗时
 */
export const updateRow = async (
  database: string,
  schema: string,
  table: string,
  rowId: string,
  values: Record<string, string | null>,
  mode: DbMode,
): Promise<DbMutationResult> => {
  assertEditable(mode);

  const columns = await readWritableColumns(database, schema, table);
  const known = new Set(columns.map((column) => column.name));
  const entries = Object.entries(values);

  if (entries.length === 0) {
    throw withCode('没有要改的列', 'EINVAL');
  }

  for (const [name] of entries) {
    if (!known.has(name)) {
      throw withCode(`表里没有列 ${name}`, 'EINVAL');
    }
  }

  const assignments = entries.map(
    ([name], index) => `${quoteIdent(name)} = $${index + 1}`,
  );
  const where = whereClause(columns, rowId, entries.length + 1);
  const sql = `update ${quoteIdent(schema)}.${quoteIdent(table)} set ${assignments.join(', ')} where ${where.sql}`;

  return runMutation(
    database,
    sql,
    [...entries.map(([, value]) => value), ...where.params],
    mode,
    `UPDATE ${schema}.${table}`,
  );
};

/**
 * 删一行：仍然必须带定位条件。
 *
 * @param database 库
 * @param schema schema
 * @param table 表
 * @param rowId 行标识
 * @param mode 档位
 * @returns 影响行数与耗时
 */
export const deleteRow = async (
  database: string,
  schema: string,
  table: string,
  rowId: string,
  mode: DbMode,
): Promise<DbMutationResult> => {
  assertEditable(mode);

  const columns = await readWritableColumns(database, schema, table);
  const where = whereClause(columns, rowId, 1);
  const sql = `delete from ${quoteIdent(schema)}.${quoteIdent(table)} where ${where.sql}`;

  return runMutation(
    database,
    sql,
    where.params,
    mode,
    `DELETE ${schema}.${table}`,
  );
};
