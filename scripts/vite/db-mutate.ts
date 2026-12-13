/**
 * 按行改数据：表格里改一格、插一行、删一行都从这里落。
 *
 * 三条硬约束：
 * 1. 只接受普通表（`relkind in ('r','p')`），视图 / 物化视图不给改；
 * 2. 定位必须有键：有主键用主键，没有主键用 `ctid`（行物理位置），两者都没有直接拒绝——
 *    `UPDATE` / `DELETE` 不带 `WHERE` 是这张页最不能出现的语句；
 * 3. 列名只从目录里取，值一律走参数占位符，拼接的只有已经转义过的标识符。
 */

import type { PoolClient } from 'pg';

import { appendLog } from './db-backup.ts';
import { modeAllows } from './db-execute.ts';
import type { DbMode } from './db-execute.ts';
import { queryRows, withWriteClient } from './db-pool.ts';
import { quoteIdent } from './db-rows.ts';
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

/** 可写列 */
type WritableColumn = {
  name: string;
  type: string;
  nullable: boolean;
};

/** 目录查询的一行 */
type ColumnRow = {
  name: string;
  type: string;
  nullable: boolean;
};

/** 取普通表的列：没有就说明不是可写关系 */
const readWritableColumns = async (
  database: string,
  schema: string,
  table: string,
): Promise<WritableColumn[]> => {
  const rows = await queryRows<ColumnRow>(
    database,
    `select a.attname as name,
            format_type(a.atttypid, a.atttypmod) as type,
            not a.attnotnull as nullable
       from pg_attribute a
       join pg_class c on c.oid = a.attrelid
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1
        and c.relname = $2
        and c.relkind in ('r', 'p')
        and a.attnum > 0
        and not a.attisdropped
      order by a.attnum`,
    [schema, table],
  );

  if (rows.length === 0) {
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

/** 解析行标识：服务端下发的 JSON，键是列名（或 `__ctid`） */
const parseRowId = (rowId: string): Record<string, string | null> => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rowId);
  } catch {
    throw withCode('行标识不合法', 'EINVAL');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw withCode('行标识不合法', 'EINVAL');
  }

  const entries = Object.entries(parsed as Record<string, unknown>);

  if (entries.length === 0) {
    throw withCode('缺少定位条件：不允许无 WHERE 的写入', 'EINVAL');
  }

  return Object.fromEntries(
    entries.map(([key, value]) => [key, value === null ? null : String(value)]),
  );
};

/** 定位条件：主键列或 `ctid`，参数从 `offset` 之后开始编号 */
const whereClause = (
  keys: Record<string, string | null>,
  offset: number,
): { sql: string; params: unknown[] } => {
  const params: unknown[] = [];
  const parts = Object.entries(keys).map(([column, value], index) => {
    params.push(value);

    if (column === '__ctid') {
      return `ctid = $${offset + index}::tid`;
    }

    return `${quoteIdent(column)} = $${offset + index}`;
  });

  return { params, sql: parts.join(' and ') };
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

  const keys = parseRowId(rowId);
  const assignments = entries.map(
    ([name], index) => `${quoteIdent(name)} = $${index + 1}`,
  );
  const where = whereClause(keys, entries.length + 1);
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
  const known = new Set(columns.map((column) => column.name));

  for (const name of Object.keys(parseRowId(rowId))) {
    if (name !== '__ctid' && !known.has(name)) {
      throw withCode(`表里没有列 ${name}`, 'EINVAL');
    }
  }

  const where = whereClause(parseRowId(rowId), 1);
  const sql = `delete from ${quoteIdent(schema)}.${quoteIdent(table)} where ${where.sql}`;

  return runMutation(
    database,
    sql,
    where.params,
    mode,
    `DELETE ${schema}.${table}`,
  );
};
