/**
 * 写 / 运维接口的请求解析：把「谁、在哪个库、什么档位、要不要确认」读成一个对象，
 * 具体做什么交给 `db-execute.ts` 与 `db-mutate.ts`。
 *
 * 只接受本站页面发起的请求（`isSameOrigin`）；档位值不在三档里直接拒，
 * 不认识的写法一律按 400 回，不猜用户想干什么。
 */

import type { IncomingMessage } from 'node:http';

import type { DbMode } from '../../../src/contracts/databases.ts';

import { isObject } from '../shared/is-object.ts';
import { isSameOrigin } from '../shared/middleware-host.ts';
import { readJsonBody } from '../shared/read-json-body.ts';
import { withCode } from '../shared/http-error.ts';

import { backupDirectory, createSnapshot, readLog } from './db-backup.ts';
import { executeSql, previewSql, terminateSession } from './db-execute.ts';
import { readHealth } from './db-health.ts';
import { deleteRow, insertRow, readEditRow, updateRow } from './db-mutate.ts';

/** SQL 长度上限：20k 够写一段建表 + 灌数据，也不会让一次回包失控 */
export const MAX_SQL_LENGTH = 20_000;

/** 读到的请求体 */
type SqlPayload = {
  database: string;
  sql: string;
  mode: DbMode;
  confirm: string;
  snapshot: boolean;
};

/** 三档之外的值 */
const MODES: DbMode[] = ['browse', 'edit', 'admin'];

/** 校验档位：缺省按浏览档（最保守），写错直接拒 */
const modeOf = (value: unknown): DbMode => {
  if (value === undefined || value === null || value === '') {
    return 'browse';
  }

  if (typeof value === 'string' && MODES.includes(value as DbMode)) {
    return value as DbMode;
  }

  throw withCode('档位只能是 browse / edit / admin', 'EINVAL');
};

/** 同源校验 + 解析 JSON 对象 */
const readObjectBody = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
  if (!isSameOrigin(req)) {
    throw withCode('只接受本站页面发起的请求', 'EFORBIDDEN');
  }

  const payload = await readJsonBody(req);

  if (!isObject(payload)) {
    throw withCode('请求体格式不正确', 'EINVAL');
  }

  return payload;
};

/** 取字符串字段 */
const stringOf = (
  payload: Record<string, unknown>,
  key: string,
  options: { required?: boolean; max?: number } = {},
): string => {
  const raw = payload[key];
  const value = typeof raw === 'string' ? raw.trim() : '';

  if (options.required && !value) {
    throw withCode(`缺少字段：${key}`, 'EINVAL');
  }

  if (options.max !== undefined && value.length > options.max) {
    throw withCode(`${key} 太长（上限 ${options.max} 字符）`, 'EINVAL');
  }

  return value;
};

/**
 * 读 SQL 台的请求：库、SQL、档位、确认短语、是否备份。
 *
 * @param req 原始请求
 * @returns 校验过的载荷
 */
export const readSqlPayload = async (req: IncomingMessage): Promise<SqlPayload> => {
  const payload = await readObjectBody(req);
  const sql = stringOf(payload, 'sql', { max: MAX_SQL_LENGTH, required: true });

  return {
    confirm: stringOf(payload, 'confirm', { max: 200 }),
    database: stringOf(payload, 'database', { required: true }),
    mode: modeOf(payload.mode),
    snapshot: payload.snapshot !== false,
    sql,
  };
};

/** `POST /preview`：分类 + 判档位 + 估影响行数，不执行 */
export const runPreview = async (req: IncomingMessage): Promise<unknown> => {
  const { database, sql, mode } = await readSqlPayload(req);

  return { preview: await previewSql(database, sql, mode) };
};

/** `POST /execute`：按档位执行，危险语句要确认短语 */
export const runExecute = async (req: IncomingMessage): Promise<unknown> => {
  const { database, sql, mode, confirm, snapshot } = await readSqlPayload(req);

  return {
    execution: await executeSql(database, sql, mode, { confirm, snapshot }),
  };
};

/** 行级写入的公共字段 */
type RowTarget = {
  database: string;
  schema: string;
  table: string;
  mode: DbMode;
};

/** 解析表定位（库 / schema / 表 / 档位） */
const rowTargetOf = (payload: Record<string, unknown>): RowTarget => ({
  database: stringOf(payload, 'database', { required: true }),
  mode: modeOf(payload.mode),
  schema: stringOf(payload, 'schema', { required: true }),
  table: stringOf(payload, 'table', { required: true }),
});

/** 解析列值表：值只能是字符串或 null */
const valuesOf = (payload: Record<string, unknown>): Record<string, string | null> => {
  const raw = payload.values;

  if (!isObject(raw)) {
    throw withCode('values 必须是对象', 'EINVAL');
  }

  return Object.fromEntries(
    Object.entries(raw).map(([key, value]) => {
      if (value === null) {
        return [key, null];
      }

      if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
        throw withCode(`列 ${key} 的值类型不支持`, 'EINVAL');
      }

      return [key, String(value)];
    }),
  );
};

/** 编辑弹窗单独读取完整值。 */
export const runReadEditRow = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const { database, schema, table, mode } = rowTargetOf(payload);
  const rowId = stringOf(payload, 'rowId', { required: true, max: 20_000 });

  return { values: await readEditRow(database, schema, table, rowId, mode) };
};

/** `POST /rows/insert` */
export const runInsertRow = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const { database, schema, table, mode } = rowTargetOf(payload);

  return {
    mutation: await insertRow(database, schema, table, valuesOf(payload), mode),
  };
};

/** `POST /rows/update` */
export const runUpdateRow = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const { database, schema, table, mode } = rowTargetOf(payload);

  return {
    mutation: await updateRow(
      database,
      schema,
      table,
      stringOf(payload, 'rowId', { required: true, max: 20_000 }),
      valuesOf(payload),
      mode,
    ),
  };
};

/** `POST /rows/delete` */
export const runDeleteRow = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const { database, schema, table, mode } = rowTargetOf(payload);

  return {
    mutation: await deleteRow(
      database,
      schema,
      table,
      stringOf(payload, 'rowId', { required: true, max: 20_000 }),
      mode,
    ),
  };
};

/** `POST /session/terminate`：档位要到管理 */
export const runTerminate = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const mode = modeOf(payload.mode);
  const pid = Number(payload.pid);

  if (mode !== 'admin') {
    throw withCode('终止会话属于管理操作：先把档位切到「管理」', 'EMODE');
  }

  if (!Number.isInteger(pid)) {
    throw withCode('pid 不合法', 'EINVAL');
  }

  return { terminated: await terminateSession(pid) };
};

/** `GET /health?database=`：表统计 / 未使用索引 / 锁 / 扩展 */
export const runHealth = async (database: string): Promise<unknown> => ({
  health: await readHealth(database),
});

/** `POST /backup`：手动给一个库做 `pg_dump` 快照，档位要到管理 */
export const runBackup = async (req: IncomingMessage): Promise<unknown> => {
  const payload = await readObjectBody(req);
  const mode = modeOf(payload.mode);

  if (mode !== 'admin') {
    throw withCode('备份属于管理操作：先把档位切到「管理」', 'EMODE');
  }

  const database = stringOf(payload, 'database', { required: true });

  return { directory: backupDirectory(), snapshot: await createSnapshot(database) };
};

/** `GET /log?limit=`：最近的执行记录，新的在前 */
export const runLog = async (limit: number): Promise<unknown> => ({
  entries: await readLog(Math.min(500, Math.max(1, Math.trunc(limit)))),
});
