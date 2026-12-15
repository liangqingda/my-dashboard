/**
 * 本机 PostgreSQL 的连接与查询收口：连接参数、连接池、只读事务、行值归一化。
 *
 * 读写分别使用独立事务。只读入口的每条语句都跑在 `BEGIN READ ONLY` 事务里，语句自带写入也会被数据库
 * 拒绝——比按关键字拦 SQL 可靠，`WITH x AS (DELETE …)` 这种写法拦关键字是拦不住的。
 * 语句超时同一次设好，调用方不必自己再设 deadline。
 *
 * 连接默认走本机 socket（`/tmp`）与当前登录用户：Homebrew 装的 postgres 默认就是 trust。
 * 换成密码认证或非本机实例时用 `DASHBOARD_PG_*` 环境变量覆盖，不把密码写进仓库。
 */

import { Pool } from 'pg';
import type { PoolClient } from 'pg';

import { errorCode } from './http-error.ts';

/** 池里借出的连接：`PoolClient` 是接口、`Pool` 是值，两笔分开放 */
type DbClient = PoolClient;

/** 语句超时：本机看表够用，卡住的语句不该把连接池占满 */
const STATEMENT_TIMEOUT_MS = 8_000;

/** 一页最多回的条数：SQL 台不带 LIMIT 时也按这个截断，别把整表塞进响应 */
const MAX_ROWS = 500;

/** 单个单元格最多保留的字符数：超长文本截断，避免一张表把回包撑到几十 MB */
const MAX_CELL_LENGTH = 2_000;

/** 连接参数：环境变量优先，默认本机 socket + 当前登录用户 */
const HOST = process.env.DASHBOARD_PG_HOST ?? '/tmp';
const PORT = Number(process.env.DASHBOARD_PG_PORT ?? '5432');
const USER = process.env.DASHBOARD_PG_USER ?? process.env.USER ?? 'postgres';
const PASSWORD = process.env.DASHBOARD_PG_PASSWORD;

/** 连接参数（给 `pg_dump` 这类子进程复用，别再各自读一遍环境变量） */
export const DB_CONNECTION = {
  /** socket 目录或主机名 */
  host: HOST,
  /** 密码；本机 trust 认证时为空串 */
  password: PASSWORD ?? '',
  /** 端口 */
  port: PORT,
  /** 角色 */
  user: USER,
} as const;

/** 一个单元格的值：日期 / 二进制 / 大数都归一化成前端能直接渲染的形状 */
export type QueryCell = string | number | boolean | null;

/** 一列的名字与类型名（`pg_type.typname`，如 `int4` / `jsonb`） */
export type QueryColumn = {
  /** 列名 */
  name: string;
  /** 类型名 */
  type: string;
};

/** 一次查询的结果 */
export type QueryOutcome = {
  /** 语句类型（`SELECT` / `INSERT` / `ALTER TABLE` …，PG 的 command tag） */
  command: string;
  /** 结果列 */
  columns: QueryColumn[];
  /** 结果行（按列顺序）；对象 / 数组已转成文本 */
  rows: QueryCell[][];
  /** 实际返回的行数（截断前） */
  rowCount: number;
  /** 是否因为超过上限被截断 */
  truncated: boolean;
  /** 语句耗时（毫秒，不含建连接） */
  durationMs: number;
};

/** 写 / 运维语句的超时：DDL 与 VACUUM 比读慢，但不能无限挂着 */
export const WRITE_STATEMENT_TIMEOUT_MS = 120_000;

/** 按数据库缓存的连接池：一个库一个，最多两条连接 */
const pools = new Map<string, Pool>();

/** 按数据库缓存的类型名表：`pg_type.oid → typname`，进程内不失效（类型很少变） */
const typeNames = new Map<string, Map<number, string>>();

/**
 * 取（或建）某个数据库的连接池。
 *
 * @param database 数据库名
 * @returns 该库的连接池
 */
const poolFor = (database: string): Pool => {
  const existing = pools.get(database);

  if (existing) {
    return existing;
  }

  const pool = new Pool({
    application_name: 'my-dashboard',
    database,
    host: HOST,
    idleTimeoutMillis: 10_000,
    max: 2,
    password: PASSWORD,
    port: PORT,
    user: USER,
  });

  // 空闲连接被服务端踢掉是正常事件；不给它挂监听会让 pg 把 error 抛到进程上
  pool.on('error', (error) => {
    console.warn(`[db] ${database} 的空闲连接断开：${error.message}`);
  });

  pools.set(database, pool);

  return pool;
};

/**
 * 在一条只读事务里跑一段逻辑，结束（成功或失败）都回滚。
 *
 * @param database 数据库名
 * @param run 拿到连接后的查询逻辑
 * @returns `run` 的返回值
 */
export const withReadOnlyClient = async <Result>(
  database: string,
  run: (client: DbClient) => Promise<Result>,
): Promise<Result> => {
  const client = await poolFor(database).connect();

  try {
    await client.query('BEGIN READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS}`);

    const result = await run(client);

    await client.query('ROLLBACK');

    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // 连接本身已经坏了：回滚失败无所谓，release 时会被池丢掉
    }

    throw error;
  } finally {
    client.release();
  }
};

/**
 * 在一条可写事务里跑一段逻辑：成功提交、失败整段回滚。
 *
 * 多条语句共用这一条事务，所以 `CREATE TABLE` + `INSERT` 这类组合要么全成要么全不成；
 * 提交由本函数负责，调用方（含 SQL 台）不许自己写 `BEGIN` / `COMMIT`。
 *
 * @param database 数据库名
 * @param run 拿到连接后的逻辑（返回结果集就给最后一条语句的）
 * @returns `run` 的返回值
 */
export const withWriteClient = async <Result>(
  database: string,
  run: (client: DbClient) => Promise<Result>,
): Promise<Result> => {
  const client = await poolFor(database).connect();

  try {
    await client.query('BEGIN');
    await client.query(
      `SET LOCAL statement_timeout = ${WRITE_STATEMENT_TIMEOUT_MS}`,
    );

    const result = await run(client);

    await client.query('COMMIT');

    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // 连接已经坏了：回滚失败按释放丢弃处理
    }

    throw error;
  } finally {
    client.release();
  }
};

/**
 * 不开事务、直接跑：`VACUUM` / `CREATE INDEX CONCURRENTLY` / `CREATE DATABASE`
 * 这类语句放进事务块会被数据库拒绝，只能裸跑（失败了就半途而废，页面会如实报错）。
 *
 * @param database 数据库名
 * @param run 拿到连接后的逻辑
 * @returns `run` 的返回值
 */
export const withBareClient = async <Result>(
  database: string,
  run: (client: DbClient) => Promise<Result>,
): Promise<Result> => {
  const client = await poolFor(database).connect();

  try {
    await client.query(`SET statement_timeout = ${WRITE_STATEMENT_TIMEOUT_MS}`);

    return await run(client);
  } finally {
    try {
      await client.query('RESET statement_timeout');
    } catch {
      // 连接已被服务端断开：复位失败无所谓，release 时会丢弃
    }

    client.release();
  }
};

/** 把值截到上限，并标出原本有多长 */
export const clip = (text: string): string =>
  text.length > MAX_CELL_LENGTH
    ? `${text.slice(0, MAX_CELL_LENGTH)}…（共 ${text.length} 字符）`
    : text;

/** 行值归一化：日期给 ISO、二进制给十六进制、对象 / 数组给 JSON 文本 */
const toCell = (value: unknown): QueryCell => {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Buffer.isBuffer(value)) {
    return `${'\\x'}${value.toString('hex')}`;
  }

  if (typeof value === 'string') {
    return clip(value);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'bigint') {
    return clip(value.toString());
  }

  try {
    return clip(JSON.stringify(value));
  } catch {
    return clip(String(value));
  }
};

/**
 * 取某个库的类型名表（首次调用时查一次 `pg_type`）。
 *
 * @param database 数据库名
 * @param client 当前连接
 * @returns oid → typname
 */
export const typeNamesFor = async (
  database: string,
  client: DbClient,
): Promise<Map<number, string>> => {
  const cached = typeNames.get(database);

  if (cached) {
    return cached;
  }

  const result = await client.query<{ oid: number; typname: string }>(
    'select oid, typname from pg_type',
  );
  const map = new Map<number, string>();

  for (const row of result.rows) {
    map.set(Number(row.oid), row.typname);
  }

  typeNames.set(database, map);

  return map;
};

/**
 * 跑一条只读语句，返回可按列 / 行渲染的结果。
 *
 * @param database 数据库名
 * @param sql 语句（只读事务内执行，写语句会被数据库拒绝）
 * @param params 参数化查询的占位值
 * @returns 列、行、耗时与截断标记
 */
export const queryReadOnly = async (
  database: string,
  sql: string,
  params: unknown[] = [],
): Promise<QueryOutcome> =>
  withReadOnlyClient(database, async (client) => {
    const names = await typeNamesFor(database, client);
    const started = Date.now();
    const result = await client.query({ text: sql, values: params });

    return buildOutcome(result, names, Date.now() - started);
  });

/**
 * 跑一条只读语句，把行按对象返回（列名即字段名）。
 *
 * 给后端自己的目录 / 统计查询用：这些查询的列名是写死的，不需要前端那套
 * 「列 → 类型名」的包装。`bigint` 会以字符串返回，调用方自己 `Number` 收口。
 *
 * @param database 数据库名
 * @param sql 语句
 * @param params 参数化查询的占位值
 * @returns 结果行
 */
export const queryRows = async <Row extends Record<string, unknown>>(
  database: string,
  sql: string,
  params: unknown[] = [],
): Promise<Row[]> =>
  withReadOnlyClient(database, async (client) => {
    const result = await client.query<Row>(sql, params);

    return result.rows;
  });

/** pg 查询结果的形状（只取用得到的几个字段，避免把整包 `QueryResult` 类型铺出去） */
type RawResult = {
  command: string;
  fields: Array<{ name: string; dataTypeID: number }>;
  rows: Array<Record<string, unknown>>;
};

/**
 * 把一次 pg 结果转成回包：列类型名、行值归一化、超长截断。
 *
 * 读与写共用：`INSERT … RETURNING` 的结果与 `SELECT` 同一副形状，页面不需要两套渲染。
 *
 * @param result pg 的结果
 * @param names 类型名表
 * @param durationMs 耗时
 * @returns 回包
 */
export const buildOutcome = async (
  result: RawResult,
  names: Map<number, string>,
  durationMs: number,
): Promise<QueryOutcome> => {
  const truncated = result.rows.length > MAX_ROWS;
  const rows = (truncated ? result.rows.slice(0, MAX_ROWS) : result.rows).map(
    (row) => result.fields.map((field) => toCell(row[field.name])),
  );

  return {
    columns: result.fields.map((field) => ({
      name: field.name,
      type: names.get(field.dataTypeID) ?? String(field.dataTypeID),
    })),
    command: result.command,
    durationMs,
    rowCount: result.rows.length,
    rows,
    truncated,
  };
};

/**
 * 把数据库错误翻成页面能直接显示的一句话。
 *
 * @param error 捕获到的错误
 * @param fallback 认不出原因时的兜底文案
 * @returns 一句人话
 */
export const dbFailureMessage = (error: unknown, fallback: string): string => {
  const code = errorCode(error);
  const message = error instanceof Error ? error.message : '';

  if (code === 'ECONNREFUSED' || /ECONNREFUSED/u.test(message)) {
    return 'PostgreSQL 没有在运行，先去「服务」页把它启动';
  }

  if (code === '28P01' || code === '28000') {
    return '数据库拒绝了这次认证：检查 DASHBOARD_PG_USER / DASHBOARD_PG_PASSWORD';
  }

  if (code === '3D000') {
    return '这个数据库已经不存在了';
  }

  if (code === '25006') {
    return '只读模式：写语句不会被执行';
  }

  if (code === '57014') {
    return `查询超过 ${STATEMENT_TIMEOUT_MS / 1000} 秒被数据库取消，缩小范围再试`;
  }

  if (code === '42501') {
    return '当前角色没有这个对象的读取权限';
  }

  if (code === '42P01') {
    return '这个表 / 视图已经不存在了';
  }

  if (/^[\u4e00-\u9fa5]/u.test(message)) {
    return message;
  }

  return message ? `${fallback}：${message}` : fallback;
};

/** 关闭全部连接池：宿主退出 / 测试收尾时调用，别把 socket 挂在那里 */
export const closeDbPools = async (): Promise<void> => {
  const closing = [...pools.values()].map((pool) => pool.end());

  pools.clear();
  typeNames.clear();

  await Promise.all(closing);
};
