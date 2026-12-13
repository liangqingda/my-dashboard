/**
 * 数据库页的本机接口：`/api/db/*`，只读。
 *
 * - `GET /api/db/overview`：实例版本、连接、关键参数与库清单；
 * - `GET /api/db/catalog?database=`：库里的 schema / 表 / 视图；
 * - `GET /api/db/table?database=&schema=&name=`：列、索引、体积；
 * - `GET /api/db/rows?database=&schema=&name=&page=&pageSize=&sort=&direction=&column=&operator=&value=`：分页数据；
 * - `GET /api/db/activity`：当前会话；
 * - `POST /api/db/query`：只读 SQL 台。
 *
 * 写接口的口径一处不多：`POST` 先过同源校验；真正的写入由数据库拒绝——
 * 所有语句都在 `BEGIN READ ONLY` 里执行（见 `db-pool.ts`），这里不做关键字黑名单。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Plugin } from 'vite';

import { readCatalog, readOverview, readSessions, readTable } from './db-catalog.ts';
import { closeDbPools, dbFailureMessage, queryReadOnly } from './db-pool.ts';
import { readRows } from './db-rows.ts';
import type { DbFilterOperator, DbRowFilter, DbRowSort } from './db-rows.ts';
import { errorCode, withCode } from './http-error.ts';
import { isObject } from './is-object.ts';
import { bothServers, isSameOrigin } from './middleware-host.ts';
import { readJsonBody } from './read-json-body.ts';

/** 挂载路径：connect 会把前缀剥掉，子路由只剩 `/overview` 这类尾巴 */
const ROUTE = '/api/db';

/** 请求体上限之外的另一道闸：SQL 台不许贴进来几 MB 的文本 */
const MAX_SQL_LENGTH = 20_000;

/** 支持的筛选方式：与 `db-rows.ts` 的联合类型保持同一份名单 */
const FILTER_OPERATORS = new Set<string>([
  'eq',
  'ne',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'isNull',
  'isNotNull',
]);

/** 回包统一带 JSON 头与「不缓存」：数据实时变，别让浏览器拿旧页 */
const sendJson = (
  res: ServerResponse,
  status: number,
  payload: unknown,
): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
};

/** 取必填查询参数：空串算缺失，直接按请求不合法报出去 */
const paramOf = (url: URL, key: string): string => {
  const value = url.searchParams.get(key)?.trim() ?? '';

  if (!value) {
    throw withCode(`缺少参数：${key}`, 'EINVAL');
  }

  return value;
};

/** 取整数查询参数：认不出就用兜底值，范围由 `readRows` 再收一遍 */
const intParamOf = (url: URL, key: string, fallback: number): number => {
  const raw = url.searchParams.get(key);
  const value = raw === null ? Number.NaN : Number(raw);

  return Number.isFinite(value) ? value : fallback;
};

/** 取可选的排序：没带列名就不排序 */
const sortOf = (url: URL): DbRowSort | undefined => {
  const column = url.searchParams.get('sort')?.trim() ?? '';

  if (!column) {
    return undefined;
  }

  return {
    column,
    direction: url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc',
  };
};

/** 取可选的筛选：列名缺省就没有筛选；操作符不在名单里直接拒 */
const filterOf = (url: URL): DbRowFilter | undefined => {
  const column = url.searchParams.get('column')?.trim() ?? '';

  if (!column) {
    return undefined;
  }

  const operator = url.searchParams.get('operator') ?? 'eq';

  if (!FILTER_OPERATORS.has(operator)) {
    throw withCode(`不支持的筛选方式：${operator}`, 'EINVAL');
  }

  return {
    column,
    operator: operator as DbFilterOperator,
    value: url.searchParams.get('value') ?? '',
  };
};

/** 只接受指定方法，其余按 405 回 */
const requireMethod = (req: IncomingMessage, method: string): void => {
  if (req.method !== method) {
    throw withCode('不支持的请求方法', 'EMETHOD');
  }
};

/** `POST /api/db/query`：只读 SQL 台 */
const runSqlQuery = async (req: IncomingMessage): Promise<unknown> => {
  if (!isSameOrigin(req)) {
    throw withCode('只接受本站页面发起的请求', 'EFORBIDDEN');
  }

  const payload = await readJsonBody(req);

  if (!isObject(payload)) {
    throw withCode('请求体格式不正确', 'EINVAL');
  }

  const database = typeof payload.database === 'string' ? payload.database.trim() : '';
  const sql = typeof payload.sql === 'string' ? payload.sql.trim() : '';

  if (!database || !sql) {
    throw withCode('数据库与 SQL 都不能为空', 'EINVAL');
  }

  if (sql.length > MAX_SQL_LENGTH) {
    throw withCode(`SQL 太长（上限 ${MAX_SQL_LENGTH} 字符）`, 'EINVAL');
  }

  return { result: await queryReadOnly(database, sql) };
};

/** 按子路径分发；每个分支自己校验方法与参数 */
const dispatch = async (req: IncomingMessage, url: URL): Promise<unknown> => {
  const path = url.pathname.replace(/\/+$/u, '');

  if (path === '/overview') {
    requireMethod(req, 'GET');

    return { overview: await readOverview() };
  }

  if (path === '/catalog') {
    requireMethod(req, 'GET');

    return { schemas: await readCatalog(paramOf(url, 'database')) };
  }

  if (path === '/table') {
    requireMethod(req, 'GET');

    const database = paramOf(url, 'database');
    const table = await readTable(
      database,
      paramOf(url, 'schema'),
      paramOf(url, 'name'),
    );

    if (!table) {
      throw withCode('这个表 / 视图已经不存在了', 'ENOENT');
    }

    return { table };
  }

  if (path === '/rows') {
    requireMethod(req, 'GET');

    return {
      page: await readRows(
        paramOf(url, 'database'),
        paramOf(url, 'schema'),
        paramOf(url, 'name'),
        {
          filter: filterOf(url),
          page: intParamOf(url, 'page', 0),
          pageSize: intParamOf(url, 'pageSize', 50),
          sort: sortOf(url),
        },
      ),
    };
  }

  if (path === '/activity') {
    requireMethod(req, 'GET');

    return { sessions: await readSessions() };
  }

  if (path === '/query') {
    requireMethod(req, 'POST');

    return runSqlQuery(req);
  }

  throw withCode('没有这个数据库接口', 'ENOENT');
};

/** 错误 → HTTP 状态：请求不合法 400、对象不存在 404、认证 / 权限 403、连不上 503 */
const statusFor = (error: unknown): number => {
  const code = errorCode(error);

  if (code === 'EINVAL') {
    return 400;
  }

  if (code === 'EMETHOD') {
    return 405;
  }

  if (code === 'EFORBIDDEN') {
    return 403;
  }

  if (code === 'ENOENT' || code === '3D000' || code === '42P01') {
    return 404;
  }

  if (code === '28P01' || code === '28000' || code === '42501') {
    return 403;
  }

  if (
    code === '25006' ||
    code === '42601' ||
    code === '42703'
  ) {
    return 400;
  }

  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === '57P01'
  ) {
    return 503;
  }

  return 500;
};

/** 一条请求的入口：分发、回包、把任何失败翻成 `{ message, code }` */
const handleRequest = async (
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> => {
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const payload = await dispatch(req, url);

    sendJson(res, 200, payload);
  } catch (error) {
    sendJson(res, statusFor(error), {
      code: errorCode(error) || 'EIO',
      message: dbFailureMessage(error, '读取数据库失败'),
    });
  }
};

/**
 * 数据库插件：dev 与 preview 挂同一段中间件，排在 `/api` 转发之前。
 *
 * preview 进程不热更插件源码：改了这里（含 `db-*.ts`）要重启宿主才生效，
 * 重启方式见 `docs/local-capability.md`。
 */
export const databases = (): Plugin => ({
  name: 'databases',
  ...bothServers((server) => {
    server.middlewares.use(ROUTE, (req, res) => {
      void handleRequest(req, res);
    });

    // 宿主退出时把连接池收掉，别在 postgres 那边留着几条 idle 连接
    server.httpServer?.once('close', () => {
      void closeDbPools();
    });
  }),
});
