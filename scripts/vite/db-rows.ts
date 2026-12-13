/**
 * 表数据分页：按主键（没有主键时按 `ctid`）稳定排序，单列筛选。
 *
 * 每行额外带一个行标识：有主键用主键值，没有主键用 `ctid`，视图没有标识。
 * 行级改 / 删只认这个标识，页面不需要自己拼 `WHERE`。
 *
 * 这里刻意不用 OFFSET + count 之外的玩法：本机库都是几十 MB 的量级，`count(*)`
 * 跑得动；真超时就退回规划器估算值，并把 `totalExact` 标成 false，页面据此把
 * 总数显示成「约 N 行」，不假装精确。
 */

import { queryReadOnly, queryRows } from './db-pool.ts';
import type { QueryCell, QueryColumn } from './db-pool.ts';
import { withCode } from './http-error.ts';

/** 单列筛选支持的操作符 */
export type DbFilterOperator =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'isNull'
  | 'isNotNull';

/** 服务端排序 */
export type DbRowSort = {
  /** 排序列（必须是这一张表的列） */
  column: string;
  /** 方向 */
  direction: 'asc' | 'desc';
};

/** 服务端筛选 */
export type DbRowFilter = {
  /** 过滤列 */
  column: string;
  /** 操作符 */
  operator: DbFilterOperator;
  /** 比较值（`isNull` / `isNotNull` 忽略） */
  value: string;
};

/** 数据页的一列：带上是否主键，前端据此定默认排序列 */
export type DbRowsColumn = QueryColumn & {
  /** 是否主键成员 */
  primary: boolean;
};

/** 一页数据 */
export type DbRowsPage = {
  /** 列（不含内部用的 `__ctid`） */
  columns: DbRowsColumn[];
  /** 行（按列顺序） */
  rows: QueryCell[][];
  /** 每行的定位标识（JSON），`null` = 这一行不可定位，不能改也不能删 */
  rowIds: Array<string | null>;
  /** 定位用的键：主键列名；没有主键时为空数组（此时按 `ctid` 定位） */
  keys: string[];
  /** 是否可改：普通表且有可用的定位方式 */
  editable: boolean;
  /** 当前页（从 0 开始） */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总行数：`totalExact` 为 false 时是估算值 */
  total: number;
  /** 总数是否精确（`count(*)` 成功才算） */
  totalExact: boolean;
  /** 是否还有下一页 */
  hasNext: boolean;
  /** 查询耗时（毫秒） */
  durationMs: number;
};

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
  options: {
    /** 页码，从 0 开始 */
    page: number;
    /** 每页条数 */
    pageSize: number;
    /** 排序；不传时按主键 / ctid 排 */
    sort?: DbRowSort;
    /** 单列筛选 */
    filter?: DbRowFilter;
  },
): Promise<DbRowsPage> => {
  const columns = await queryRows<RowColumn>(
    database,
    `select a.attname as name,
            format_type(a.atttypid, a.atttypmod) as type,
            exists (select 1
                      from pg_index i
                     where i.indrelid = a.attrelid
                       and i.indisprimary
                       and a.attnum = any(i.indkey)) as primary,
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

  const orderParts: string[] = [];

  if (options.sort) {
    orderParts.push(
      `${quoteIdent(options.sort.column)} ${options.sort.direction === 'desc' ? 'DESC' : 'ASC'} nulls last`,
    );
  } else {
    const primaryKey = columns
      .filter((column) => column.primary)
      .map((column) => `${quoteIdent(column.name)} ASC`);

    if (primaryKey.length > 0) {
      orderParts.push(...primaryKey);
    } else if (columns[0]?.kind === 'r' || columns[0]?.kind === 'p') {
      // 没有主键的普通表用物理位置兜住翻页稳定性；视图没有 ctid，只能不排序
      orderParts.push('ctid ASC');
    }
  }

  const where = conditions.length > 0 ? ` where ${conditions.join(' and ')}` : '';
  const order = orderParts.length > 0 ? ` order by ${orderParts.join(', ')}` : '';
  const estimate = Number(columns[0]?.row_estimate ?? 0);
  let total = estimate;
  let totalExact = false;

  try {
    const counted = await queryRows<{ count: string }>(
      database,
      `select count(*)::bigint as count from ${target}${where}`,
      values,
    );

    total = Number(counted[0]?.count ?? 0);
    totalExact = true;
  } catch {
    // count 超时：沿用规划器估算值，页面会把总数显示成「约 N 行」
  }

  const primaryNames = new Set(
    columns.filter((column) => column.primary).map((column) => column.name),
  );
  const writable = columns[0]?.kind === 'r' || columns[0]?.kind === 'p';
  const hasPrimary = primaryNames.size > 0;
  // 没有主键的普通表补一列物理位置：它是这张表唯一能稳定定位到某一行、又不要求用户改表结构的东西
  const ctidSelect = writable && !hasPrimary ? ', ctid::text as __ctid' : '';
  const result = await queryReadOnly(
    database,
    `select *${ctidSelect} from ${target}${where}${order} limit ${pageSize} offset ${page * pageSize}`,
    values,
  );

  const visible = result.columns.filter((column) => column.name !== '__ctid');
  const ctidIndex = result.columns.findIndex((column) => column.name === '__ctid');
  const keyIndexes = visible.flatMap((column, index) =>
    primaryNames.has(column.name) ? [{ index, name: column.name }] : [],
  );
  const rowIds = result.rows.map((row) => {
    if (hasPrimary) {
      return JSON.stringify(
        Object.fromEntries(keyIndexes.map((item) => [item.name, row[item.index] ?? null])),
      );
    }

    if (ctidIndex >= 0) {
      return JSON.stringify({ __ctid: row[ctidIndex] ?? null });
    }

    return null;
  });

  return {
    columns: visible.map((column) => ({
      name: column.name,
      primary: primaryNames.has(column.name),
      type: column.type,
    })),
    durationMs: result.durationMs,
    editable: writable && (hasPrimary || ctidIndex >= 0),
    hasNext: totalExact
      ? (page + 1) * pageSize < total
      : result.rows.length === pageSize,
    keys: [...primaryNames],
    page,
    pageSize,
    rowIds,
    rows: result.rows.map((row) => row.slice(0, visible.length)),
    total,
    totalExact,
  };
};
