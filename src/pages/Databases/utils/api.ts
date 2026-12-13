/**
 * 数据库页的本机接口调用：只拼请求与解回包，不掺业务判断。
 *
 * 回包形状只校验外层（对象 / 数组），字段内部按 `types.ts` 的契约直接使用：
 * 服务端与页面同仓、同一次改动维护，字段级逐项校验只是把契约抄第三遍。
 */

import { fetchJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

import type {
  DbOverview,
  DbQueryResult,
  DbRowFilter,
  DbRowsPage,
  DbRowSort,
  DbSchema,
  DbSession,
  DbTable,
  DbTarget,
} from '../types';

/** 端点前缀：与 `scripts/vite/db.ts` 的挂载路径同一份 */
const DB_PREFIX = '/api/db';

/** 回包外层形状校验：`kind` 说明这个键应当是对象还是数组 */
const envelopeOf = <Payload>(
  payload: unknown,
  key: string,
  kind: 'object' | 'array',
): Payload | null => {
  if (!isObject(payload)) {
    return null;
  }

  const value = payload[key];
  const valid = kind === 'array' ? Array.isArray(value) : isObject(value);

  return valid ? (payload as Payload) : null;
};

/** 拼查询串：空参数不写进地址 */
const withParams = (path: string, params: URLSearchParams): string => {
  const query = params.toString();

  return query ? `${DB_PREFIX}${path}?${query}` : `${DB_PREFIX}${path}`;
};

/**
 * 实例概览。
 *
 * @returns 版本、连接、库清单
 */
export const fetchDbOverview = (): Promise<{ overview: DbOverview }> =>
  fetchJson(`${DB_PREFIX}/overview`, {
    failureMessage: '读取数据库概览失败',
    parse: (payload) => envelopeOf<{ overview: DbOverview }>(payload, 'overview', 'object'),
    payloadLabel: '数据库概览',
  });

/**
 * 一个库的 schema 与对象清单。
 *
 * @param database 库名
 * @returns 按 schema 分组
 */
export const fetchDbCatalog = (database: string): Promise<{ schemas: DbSchema[] }> =>
  fetchJson(withParams('/catalog', new URLSearchParams({ database })), {
    failureMessage: '读取库结构失败',
    parse: (payload) => envelopeOf<{ schemas: DbSchema[] }>(payload, 'schemas', 'array'),
    payloadLabel: '库结构',
  });

/**
 * 一张表 / 视图的结构。
 *
 * @param target 选中的对象
 * @returns 列、索引、体积
 */
export const fetchDbTable = (target: DbTarget): Promise<{ table: DbTable }> => {
  const params = new URLSearchParams({
    database: target.database,
    name: target.name,
    schema: target.schema,
  });

  return fetchJson(withParams('/table', params), {
    failureMessage: '读取表结构失败',
    parse: (payload) => envelopeOf<{ table: DbTable }>(payload, 'table', 'object'),
    payloadLabel: '表结构',
  });
};

/**
 * 一页表数据。
 *
 * @param target 选中的对象
 * @param options 分页、排序与筛选
 * @returns 列、行与总数
 */
export const fetchDbRows = (
  target: DbTarget,
  options: {
    /** 页码（从 0 开始） */
    page: number;
    /** 每页条数 */
    pageSize: number;
    /** 排序 */
    sort?: DbRowSort;
    /** 筛选 */
    filter?: DbRowFilter;
  },
): Promise<{ page: DbRowsPage }> => {
  const params = new URLSearchParams({
    database: target.database,
    name: target.name,
    page: String(options.page),
    pageSize: String(options.pageSize),
    schema: target.schema,
    ...(options.sort
      ? { direction: options.sort.direction, sort: options.sort.column }
      : {}),
    ...(options.filter
      ? {
          column: options.filter.column,
          operator: options.filter.operator,
          value: options.filter.value,
        }
      : {}),
  });

  return fetchJson(withParams('/rows', params), {
    failureMessage: '读取表数据失败',
    parse: (payload) => envelopeOf<{ page: DbRowsPage }>(payload, 'page', 'object'),
    payloadLabel: '表数据',
  });
};

/**
 * 当前客户端会话。
 *
 * @returns 会话清单
 */
export const fetchDbSessions = (): Promise<{ sessions: DbSession[] }> =>
  fetchJson(`${DB_PREFIX}/activity`, {
    failureMessage: '读取会话失败',
    parse: (payload) => envelopeOf<{ sessions: DbSession[] }>(payload, 'sessions', 'array'),
    payloadLabel: '会话数据',
  });

/**
 * 跑一条只读 SQL。
 *
 * @param database 目标库
 * @param sql 语句
 * @returns 列、行与耗时
 */
export const runDbQuery = (
  database: string,
  sql: string,
): Promise<{ result: DbQueryResult }> =>
  fetchJson(`${DB_PREFIX}/query`, {
    body: { database, sql },
    failureMessage: '执行 SQL 失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ result: DbQueryResult }>(payload, 'result', 'object'),
    payloadLabel: '查询结果',
  });
