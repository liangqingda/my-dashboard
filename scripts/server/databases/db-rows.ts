/**
 * 表数据分页：按主键（没有主键时按 `ctid`）稳定排序，单列筛选。
 *
 * 每行额外带一个行标识：仅有主键的表允许逐行改删。
 * 行级改 / 删只认这个标识，页面不需要自己拼 `WHERE`。
 *
 * 总数短期复用，超时退回估算。翻页依据额外读取的一行。
 */

import type { DbRowsOptions, DbRowSort, DbRowsPage } from '../../../src/contracts/databases.ts';

import { withCode } from '../shared/http-error.ts';

import { cachedPageValue, invalidatePages } from './db-cache.ts';
import { clip, queryRows, withReadOnlyClient } from './db-pool.ts';
import { streamRows } from './db-stream.ts';

/** 列探测查询的一行 */
type RowColumn = {
  name: string;
  type: string;
  primary: boolean;
  kind: string;
  row_estimate: string;
};

/** 每页条数的上下限：0 条没有意义，大于 500 一次回包太大（界面自己的档位是另一回事） */
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 500;

/** 操作符 → SQL 运算符（`contains` / null 判定单独拼） */
const COMPARISONS: Record<'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte', string> = {
  eq: '=',
  ne: '<>',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
};

/** 标识符加引号：schema / 表 / 列名都从目录里取，仍然按 SQL 规则转义一遍 */
export const quoteIdent = (value: string): string => `"${value.replace(/"/gu, '""')}"`;

/** 把用户输入里的 LIKE 通配符转义掉，`contains` 才是「包含这段文字」 */
const escapeLike = (value: string): string =>
  value.replace(/[\\%_]/gu, (match) => `\\${match}`);

/** 同值时追加剩余主键。无主键的实体表用关系和物理位置区分分区内外的行。 */
export const rowOrder = (
  columns: Pick<RowColumn, 'name' | 'primary' | 'kind'>[],
  sort?: DbRowSort,
): string => {
  const parts = sort
    ? [`${quoteIdent(sort.column)} ${sort.direction === 'desc' ? 'DESC' : 'ASC'} nulls last`]
    : [];
  const keys = columns.filter((column) => column.primary);

  for (const key of keys) {
    if (key.name !== sort?.column) {
      parts.push(`${quoteIdent(key.name)} ASC`);
    }
  }

  if (!keys.length && columns[0] && ['r', 'p', 'm'].includes(columns[0].kind)) {
    parts.push('tableoid ASC', 'ctid ASC');
  }

  return parts.length ? ` order by ${parts.join(', ')}` : '';
};

/** 列表与写入共用主键定义，排除 INCLUDE 列。 */
export const readRowColumns = async (database: string, schema: string, name: string) => {
  const columns = await queryRows<RowColumn>(
    database,
    `select a.attname as name,
            format_type(a.atttypid, a.atttypmod) as type,
            exists (select 1
                      from pg_index i
                     where i.indrelid = a.attrelid
                       and i.indisprimary
                       and a.attnum = any(i.indkey[0:i.indnkeyatts - 1])) as primary,
            c.relkind as kind,
            greatest(c.reltuples, 0)::bigint as row_estimate
       from pg_attribute a
       join pg_class c on c.oid = a.attrelid
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1
        and c.relname = $2
        and c.relkind in ('r', 'p', 'v', 'm')
        and a.attnum > 0
        and not a.attisdropped
      order by a.attnum`,
    [schema, name],
  );

  if (columns.length === 0) {
    throw withCode('这个表 / 视图已经不存在了', 'ENOENT');
  }

  return columns;
};

/** 保留 PostgreSQL 文本格式，避免时间精度、数组和大数在 JS 转换中丢失。 */
const textTypes = { getTypeParser: () => (value: string) => value };

export const readTextRows = async (database: string, text: string, values: unknown[]) =>
  withReadOnlyClient(database, async (client) => {
    const result = await client.query<Array<string | null>>({
      rowMode: 'array',
      text,
      types: textTypes,
      values,
    });

    return result.rows;
  });

/**
 * 读一页表数据。
 *
 * @param database 库名
 * @param schema schema 名
 * @param name 表名
 * @param options 分页、排序与筛选
 * @returns 一页数据；表不存在时抛 `ENOENT`
 */
export const readRows = async (
  database: string,
  schema: string,
  name: string,
  options: DbRowsOptions,
): Promise<DbRowsPage> => {
  if (options.refresh) {
    invalidatePages(database);
  }

  const columns = await cachedPageValue(database, ['columns', schema, name], () =>
    readRowColumns(database, schema, name),
  );
  const names = new Set(columns.map((column) => column.name));
  const page = Number.isFinite(options.page) ? Math.max(0, Math.trunc(options.page)) : 0;
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(
      MIN_PAGE_SIZE,
      Number.isFinite(options.pageSize) ? Math.trunc(options.pageSize) : 50,
    ),
  );
  const target = `${quoteIdent(schema)}.${quoteIdent(name)}`;
  const values: unknown[] = [];
  const conditions: string[] = [];

  if (options.sort && !names.has(options.sort.column)) {
    throw withCode(`没有这一列：${options.sort.column}`, 'EINVAL');
  }

  if (options.filter) {
    const { column, operator, value } = options.filter;

    if (!names.has(column)) {
      throw withCode(`没有这一列：${column}`, 'EINVAL');
    }

    if (operator === 'isNull' || operator === 'isNotNull') {
      conditions.push(`${quoteIdent(column)} is ${operator === 'isNull' ? '' : 'not '}null`);
    } else if (operator === 'contains') {
      values.push(`%${escapeLike(value)}%`);
      conditions.push(`${quoteIdent(column)}::text ilike $${values.length}`);
    } else {
      const comparison = COMPARISONS[operator];

      if (!comparison) {
        throw withCode(`不支持的筛选方式：${operator}`, 'EINVAL');
      }

      values.push(value);
      conditions.push(`${quoteIdent(column)} ${comparison} $${values.length}`);
    }
  }

  const where = conditions.length > 0 ? ` where ${conditions.join(' and ')}` : '';
  const order = rowOrder(columns, options.sort);
  const started = Date.now();
  const count = cachedPageValue(database, ['count', target, where, ...values], async () => {
    try {
      return await withReadOnlyClient(database, async (client) => {
        await client.query('SET LOCAL statement_timeout = 500');
        const result = await client.query<{ count: string }>(
          `select count(*)::bigint as count from ${target}${where}`,
          values,
        );

        return { total: Number(result.rows[0]?.count), totalExact: true };
      });
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === '57014')) {
        throw error;
      }

      return { total: Number(columns[0]?.row_estimate ?? 0), totalExact: false };
    }
  });

  const primaryNames = new Set(
    columns.filter((column) => column.primary).map((column) => column.name),
  );
  const writable = columns[0]?.kind === 'r' || columns[0]?.kind === 'p';
  const fields = columns.map((column) => quoteIdent(column.name)).join(', ');
  const text = `select ${fields} from ${target}${where}${order} limit ${pageSize + 1} offset ${page * pageSize}`;
  const keyIndexes = columns.flatMap((column, index) =>
    column.primary ? [{ index, name: column.name }] : [],
  );
  const rowIds: DbRowsPage['rowIds'] = [];
  const rows: DbRowsPage['rows'] = [];
  let hasNext = false;
  const pageQuery = withReadOnlyClient(database, (client) =>
    streamRows<Array<string | null>>(client, { rowMode: 'array', text, types: textTypes, values }, (row) => {
      if (rows.length === pageSize) {
        hasNext = true;

        return;
      }

      rowIds.push(keyIndexes.length
        ? JSON.stringify(Object.fromEntries(keyIndexes.map(({ name: key, index }) => [key, row[index]])))
        : null);
      rows.push(row.map((cell) => cell === null ? null : clip(cell)));
    }),
  );
  const [{ total, totalExact }] = await Promise.all([count, pageQuery]);

  return {
    columns: columns.map(({ name: key, primary, type }) => ({ name: key, primary, type })),
    durationMs: Date.now() - started,
    editable: writable,
    hasNext,
    keys: [...primaryNames],
    page,
    pageSize,
    rowIds,
    rows,
    total,
    totalExact,
  };
};
