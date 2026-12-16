/**
 * 数据库页的本机接口：`/api/db/*`。
 *
 * 读：
 * - `GET /overview`：实例版本、连接、关键参数与库清单；
 * - `GET /catalog?database=`：库里的 schema / 表 / 视图；
 * - `GET /table?database=&schema=&name=`：列、索引、体积；
 * - `GET /rows?database=&schema=&name=&page=&pageSize=&sort=&direction=&column=&operator=&value=`：分页数据；
 * - `GET /activity`：当前会话；
 * - `GET /health?database=`：表统计、未使用索引、锁与扩展；
 * - `GET /log?limit=`：最近的执行记录。
 *
 * 写：
 * - `POST /preview`：分类 + 判档位 + 估影响行数，不执行；
 * - `POST /execute`：按档位执行 SQL（危险语句要确认短语）；
 * - `POST /rows/insert|update|delete`：行级写入，定位只认服务端下发的行标识；
 * - `POST /session/terminate`：终止会话；
 * - `POST /backup`：手动做一次 `pg_dump` 快照。
 *
 * 档位与危险判定在 `db-execute.ts` / `db-guard.ts`：页面上的按钮只是提示，
 * 拦截在服务端；`browse` 档仍然走 `BEGIN READ ONLY`，写语句由数据库自己拒绝。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Plugin } from 'vite';

import type {
  DbFilterOperator,
  DbRowFilter,
  DbRowSort,
} from '../../../src/contracts/databases.ts';

import { errorCode, withCode } from '../shared/http-error.ts';
import { bothServers } from '../shared/middleware-host.ts';

import { readCatalog, readOverview, readSessions, readTable } from './db-catalog.ts';
import { closeDbPools, dbFailureMessage } from './db-pool.ts';
import { readRows } from './db-rows.ts';
import {
  runBackup,
  runDeleteRow,
  runExecute,
  runHealth,
  runInsertRow,
  runReadEditRow,
  runLog,
  runPreview,
  runTerminate,
  runUpdateRow,
} from './db-write-routes.ts';

/** 挂载路径：connect 会把前缀剥掉，子路由只剩 `/overview` 这类尾巴 */
const ROUTE = '/api/db';

/** 支持的筛选方式：按共享契约检查所有操作符 */
const FILTER_OPERATORS: Record<DbFilterOperator, true> = {
  eq: true,
  ne: true,
  gt: true,
  gte: true,
  lt: true,
  lte: true,
  contains: true,
  isNull: true,
  isNotNull: true,
};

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

  if (!Object.hasOwn(FILTER_OPERATORS, operator)) {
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
          refresh: url.searchParams.get('refresh') === '1',
          sort: sortOf(url),
        },
      ),
    };
  }

  if (path === '/activity') {
    requireMethod(req, 'GET');

    return { sessions: await readSessions() };
  }

  if (path === '/health') {
    requireMethod(req, 'GET');

    return runHealth(paramOf(url, 'database'));
  }

  if (path === '/log') {
    requireMethod(req, 'GET');

    return runLog(intParamOf(url, 'limit', 50));
  }

  if (path === '/preview') {
    requireMethod(req, 'POST');

    return runPreview(req);
  }

  if (path === '/execute') {
    requireMethod(req, 'POST');

    return runExecute(req);
  }

  if (path === '/rows/detail') {
    requireMethod(req, 'POST');

    return runReadEditRow(req);
  }

  if (path === '/rows/insert') {
    requireMethod(req, 'POST');

    return runInsertRow(req);
  }

  if (path === '/rows/update') {
    requireMethod(req, 'POST');

    return runUpdateRow(req);
  }

  if (path === '/rows/delete') {
    requireMethod(req, 'POST');

    return runDeleteRow(req);
  }

  if (path === '/session/terminate') {
    requireMethod(req, 'POST');

    return runTerminate(req);
  }

  if (path === '/backup') {
    requireMethod(req, 'POST');

    return runBackup(req);
  }

  throw withCode('没有这个数据库接口', 'ENOENT');
};

/** 错误 → HTTP 状态：请求不合法 400、对象不存在 404、认证 / 权限 403、连不上 503 */
const statusFor = (error: unknown): number => {
  const code = errorCode(error);

  if (code === 'EINVAL' || code === '25006') {
    return 400;
  }

  if (code === 'EMETHOD') {
    return 405;
  }

  if (code === 'EFORBIDDEN' || code === 'EMODE') {
    return 403;
  }

  if (code === 'ECONFLICT' || code === 'ECONFIRM') {
    return 409;
  }

  if (code === 'ENOENT' || code === '3D000' || code === '42P01') {
    return 404;
  }

  if (code === '28P01' || code === '28000' || code === '42501') {
    return 403;
  }

  if (code === '42601' || code === '42703') {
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
