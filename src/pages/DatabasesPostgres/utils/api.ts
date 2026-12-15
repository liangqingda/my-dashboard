/**
 * 数据库页的本机接口调用：只拼请求与解回包，不掺业务判断。
 *
 * 回包形状只校验外层（对象 / 数组），字段内部按 `types.ts` 的契约直接使用：
 * 服务端与页面同仓、同一次改动维护，字段级逐项校验只是把契约抄第三遍。
 */

import { fetchJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

import type {
  DbCell,
  DbExecution,
  DbHealth,
  DbLogEntry,
  DbMode,
  DbMutation,
  DbOverview,
  DbPreview,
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
 * 执行前的预检：分类、判档位、估影响行数，不执行。
 *
 * @param database 目标库
 * @param sql 语句
 * @param mode 当前档位
 * @returns 预检结果
 */
export const runDbPreview = (
  database: string,
  sql: string,
  mode: DbMode,
): Promise<{ preview: DbPreview }> =>
  fetchJson(`${DB_PREFIX}/preview`, {
    body: { database, mode, sql },
    failureMessage: '预检失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ preview: DbPreview }>(payload, 'preview', 'object'),
    payloadLabel: '预检结果',
  });

/**
 * 执行一段 SQL。
 *
 * @param database 目标库
 * @param sql 语句
 * @param mode 当前档位
 * @param options 确认短语与是否备份
 * @returns 逐条结果与旁路说明
 */
export const runDbExecute = (
  database: string,
  sql: string,
  mode: DbMode,
  options: { confirm?: string; snapshot?: boolean } = {},
): Promise<{ execution: DbExecution }> =>
  fetchJson(`${DB_PREFIX}/execute`, {
    body: { confirm: options.confirm ?? '', database, mode, snapshot: options.snapshot !== false, sql },
    failureMessage: '执行 SQL 失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ execution: DbExecution }>(payload, 'execution', 'object'),
    payloadLabel: '执行结果',
  });

/** 行级写入的公共入参 */
type RowWriteBase = {
  /** 目标对象 */
  target: DbTarget;
  /** 档位 */
  mode: DbMode;
};

/**
 * 插一行。
 *
 * @param input 目标、档位与列值
 * @returns 影响行数
 */
export const insertDbRow = (input: RowWriteBase & {
  /** 列值；`null` 写 NULL */
  values: Record<string, DbCell>;
}): Promise<{ mutation: DbMutation }> =>
  fetchJson(`${DB_PREFIX}/rows/insert`, {
    body: {
      database: input.target.database,
      mode: input.mode,
      schema: input.target.schema,
      table: input.target.name,
      values: input.values,
    },
    failureMessage: '插入失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ mutation: DbMutation }>(payload, 'mutation', 'object'),
    payloadLabel: '插入结果',
  });

/** 按完整主键读取编辑原值，列表摘要永远不进入表单。 */
export const fetchEditRow = (input: RowWriteBase & { rowId: string }) =>
  fetchJson(`${DB_PREFIX}/rows/detail`, {
    body: {
      database: input.target.database,
      mode: input.mode,
      rowId: input.rowId,
      schema: input.target.schema,
      table: input.target.name,
    },
    failureMessage: '读取原值失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ values: Record<string, string | null> }>(payload, 'values', 'object'),
    payloadLabel: '编辑原值',
  });

/**
 * 改一行。
 *
 * @param input 目标、档位、行标识与要改的列
 * @returns 影响行数
 */
export const updateDbRow = (input: RowWriteBase & {
  /** 行标识（服务端下发） */
  rowId: string;
  /** 要改的列 */
  values: Record<string, DbCell>;
}): Promise<{ mutation: DbMutation }> =>
  fetchJson(`${DB_PREFIX}/rows/update`, {
    body: {
      database: input.target.database,
      mode: input.mode,
      rowId: input.rowId,
      schema: input.target.schema,
      table: input.target.name,
      values: input.values,
    },
    failureMessage: '保存失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ mutation: DbMutation }>(payload, 'mutation', 'object'),
    payloadLabel: '保存结果',
  });

/**
 * 删一行。
 *
 * @param input 目标、档位与行标识
 * @returns 影响行数
 */
export const deleteDbRow = (input: RowWriteBase & {
  /** 行标识 */
  rowId: string;
}): Promise<{ mutation: DbMutation }> =>
  fetchJson(`${DB_PREFIX}/rows/delete`, {
    body: {
      database: input.target.database,
      mode: input.mode,
      rowId: input.rowId,
      schema: input.target.schema,
      table: input.target.name,
    },
    failureMessage: '删除失败',
    method: 'POST',
    parse: (payload) => envelopeOf<{ mutation: DbMutation }>(payload, 'mutation', 'object'),
    payloadLabel: '删除结果',
  });

/**
 * 一个库的健康快照。
 *
 * @param database 库名
 * @returns 表统计、未使用索引、锁与扩展
 */
export const fetchDbHealth = (database: string): Promise<{ health: DbHealth }> =>
  fetchJson(withParams('/health', new URLSearchParams({ database })), {
    failureMessage: '读取实例健康失败',
    parse: (payload) => envelopeOf<{ health: DbHealth }>(payload, 'health', 'object'),
    payloadLabel: '实例健康',
  });

/**
 * 最近的执行记录。
 *
 * @param limit 条数
 * @returns 新的在前
 */
export const fetchDbLog = (limit: number): Promise<{ entries: DbLogEntry[] }> =>
  fetchJson(withParams('/log', new URLSearchParams({ limit: String(limit) })), {
    failureMessage: '读取执行日志失败',
    parse: (payload) => envelopeOf<{ entries: DbLogEntry[] }>(payload, 'entries', 'array'),
    payloadLabel: '执行日志',
  });

/**
 * 终止一个会话。
 *
 * @param pid 进程 id
 * @param mode 档位（必须管理）
 * @returns 目标是否被终止
 */
export const terminateDbSession = (pid: number, mode: DbMode): Promise<{ terminated: boolean }> =>
  fetchJson(`${DB_PREFIX}/session/terminate`, {
    body: { mode, pid },
    failureMessage: '终止会话失败',
    method: 'POST',
    parse: (payload) =>
      isObject(payload) && typeof payload.terminated === 'boolean'
        ? (payload as { terminated: boolean })
        : null,
    payloadLabel: '终止结果',
  });

/**
 * 手动给一个库做快照。
 *
 * @param database 库名
 * @param mode 档位（必须管理）
 * @returns 快照路径与体积
 */
export const createDbBackup = (
  database: string,
  mode: DbMode,
): Promise<{ directory: string; snapshot: { path: string; bytes: number } }> =>
  fetchJson(`${DB_PREFIX}/backup`, {
    body: { database, mode },
    failureMessage: '备份失败',
    method: 'POST',
    parse: (payload) =>
      envelopeOf<{ directory: string; snapshot: { path: string; bytes: number } }>(
        payload,
        'snapshot',
        'object',
      ),
    payloadLabel: '备份结果',
  });
