/**
 * 语句的执行与档位拦截：三档模式在这里真正生效，页面上的按钮只是提示。
 *
 * - `browse` 只放行读：走的仍是 `BEGIN READ ONLY`，写语句由数据库自己拒绝；
 * - `edit` 加数据写入（DML）；
 * - `admin` 全放行，含 DDL 与运维。
 *
 * 多语句共用一条事务：要么全成要么全不成；`VACUUM` / `CREATE INDEX CONCURRENTLY` /
 * `CREATE DATABASE` 这类不能进事务块的语句改为逐条裸跑，成功与失败都逐条记录。
 * 危险语句（没有 WHERE 的写、TRUNCATE、DROP …）要调用方把手打短语原样传回来才执行。
 */

import type { PoolClient } from 'pg';

import { appendLog, createSnapshot } from './db-backup.ts';
import type { DbSnapshot } from './db-backup.ts';
import { MAINTENANCE_DATABASE } from './db-catalog.ts';
import { classifySql } from './db-guard.ts';
import type { ClassifiedStatement, SqlKind } from './db-guard.ts';
import {
  buildOutcome,
  queryReadOnly,
  queryRows,
  typeNamesFor,
  withBareClient,
  withWriteClient,
} from './db-pool.ts';
import type { QueryOutcome } from './db-pool.ts';
import { errorCode, withCode } from './http-error.ts';

/** 页面档位：浏览 / 编辑 / 管理 */
export type DbMode = 'browse' | 'edit' | 'admin';

/**
 * 当前档位是否放行某一类语句（写行接口也走这一份，不各自判 mode）。
 *
 * @param mode 档位
 * @param kind 语句大类
 * @returns 是否放行
 */
export const modeAllows = (mode: DbMode, kind: SqlKind): boolean =>
  MODE_KINDS[mode].includes(kind);

/** 每档放行的语句大类 */
const MODE_KINDS: Record<DbMode, readonly SqlKind[]> = {
  admin: ['read', 'write', 'ddl', 'admin'],
  browse: ['read'],
  edit: ['read', 'write'],
};

/** 一次预检的结果：页面据此在确认弹窗里说清楚「会发生什么」 */
export type DbPreview = {
  /** 当前档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: SqlKind;
  /** 当前档位是否允许执行 */
  allowed: boolean;
  /** 逐条分类 */
  statements: ClassifiedStatement[];
  /** 是否需要二次确认 */
  requiresConfirm: boolean;
  /** 需要手打的短语 */
  confirmPhrase: string;
  /** 是否需要裸跑（不进事务） */
  bare: boolean;
  /** 预计影响行数（单条读 / 写且能取到计划时给） */
  estimate: number | null;
  /** 不允许时的原因（能直接给用户看） */
  reason: string;
};

/** 逐条执行的结果 */
export type DbStatementOutcome = {
  /** 语句开头（长语句截断显示） */
  text: string;
  /** command tag */
  command: string;
  /** 影响行数 */
  affected: number;
};

/** 一次执行的结果 */
export type DbExecution = {
  /** 档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: SqlKind;
  /** 逐条结果 */
  statements: DbStatementOutcome[];
  /** 总耗时 */
  durationMs: number;
  /** 最后一条有结果集的语句（`INSERT … RETURNING`、`SELECT` 都在这里） */
  result: QueryOutcome | null;
  /** 这次执行前的快照 */
  snapshot: DbSnapshot | null;
  /** 快照 / 日志这类旁路动作的说明（失败也给一句，不假装成功） */
  note: string;
};

/** 把档位压成一句话：拦下来时直接告诉用户该切哪一档 */
const modeHint = (kind: SqlKind): string =>
  kind === 'write'
    ? '这是写数据的语句，先把档位切到「编辑」'
    : '这条语句会改结构或动实例，先把档位切到「管理」';

/** 单条语句的预计影响行数：`EXPLAIN` 取顶层 Plan Rows，取不到就返回 null */
const estimateOf = async (
  database: string,
  statement: ClassifiedStatement,
): Promise<number | null> => {
  if (statement.kind !== 'read' && statement.kind !== 'write') {
    return null;
  }

  try {
    const rows = await queryReadOnly(database, `explain (format json) ${statement.text}`);
    const cell = rows.rows[0]?.[0];
    const parsed = typeof cell === 'string' ? (JSON.parse(cell) as unknown) : null;
    const first = Array.isArray(parsed) ? (parsed[0] as { Plan?: Record<string, unknown> }) : null;
    const planned = first?.Plan?.['Plan Rows'];

    return typeof planned === 'number' ? planned : null;
  } catch {
    // 权限 / 语法 / 特殊语句都可能让 EXPLAIN 失败：预检不带估算，不把它当错误
    return null;
  }
};

/**
 * 预检一段 SQL：分类、判档位、估影响行数，不执行。
 *
 * @param database 目标库
 * @param sql 用户输入
 * @param mode 当前档位
 * @returns 预检结果
 */
export const previewSql = async (
  database: string,
  sql: string,
  mode: DbMode,
): Promise<DbPreview> => {
  const plan = classifySql(sql);
  const allowed = plan.statements.every((statement) =>
    MODE_KINDS[mode].includes(statement.kind),
  );
  const blocked = plan.statements.find(
    (statement) => !MODE_KINDS[mode].includes(statement.kind),
  );
  const estimate =
    plan.statements.length === 1
      ? await estimateOf(database, plan.statements[0] as ClassifiedStatement)
      : null;

  return {
    allowed,
    bare: plan.bare,
    confirmPhrase: plan.confirmPhrase,
    estimate,
    kind: plan.kind,
    mode,
    reason: allowed || !blocked ? '' : modeHint(blocked.kind),
    requiresConfirm: plan.requiresConfirm,
    statements: plan.statements,
  };
};

/** 执行一条语句并记下 command / affected */
const runStatement = async (
  client: PoolClient,
  statement: ClassifiedStatement,
): Promise<{ command: string; affected: number; result: unknown }> => {
  const result = await client.query({ text: statement.text });

  return {
    affected: result.rowCount ?? 0,
    command: result.command,
    result,
  };
};

/** 把逐条结果收成回包：有结果集的最后一条作为 `result` */
const collect = async (
  client: PoolClient,
  statements: ClassifiedStatement[],
  started: number,
  namesPromise: Promise<Map<number, string>>,
): Promise<{ outcomes: DbStatementOutcome[]; result: QueryOutcome | null }> => {
  const outcomes: DbStatementOutcome[] = [];
  let result: QueryOutcome | null = null;

  for (const statement of statements) {
    const outcome = await runStatement(client, statement);
    const raw = outcome.result as {
      command: string;
      fields: Array<{ name: string; dataTypeID: number }>;
      rows: Array<Record<string, unknown>>;
    };

    outcomes.push({
      affected: outcome.affected,
      command: outcome.command,
      text: statement.text.slice(0, 200),
    });

    if (raw.fields.length > 0) {
      result = await buildOutcome(
        raw,
        await namesPromise,
        Date.now() - started,
      );
    }
  }

  return { outcomes, result };
};

/**
 * 执行一段 SQL：按档位拦、按需确认、按需备份，最后写一条执行日志。
 *
 * @param database 目标库
 * @param sql 用户输入
 * @param mode 当前档位
 * @param options 确认短语与是否备份
 * @returns 逐条结果与旁路说明
 */
export const executeSql = async (
  database: string,
  sql: string,
  mode: DbMode,
  options: { confirm?: string; snapshot?: boolean } = {},
): Promise<DbExecution> => {
  const plan = classifySql(sql);
  const blocked = plan.statements.find(
    (statement) => !MODE_KINDS[mode].includes(statement.kind),
  );

  if (blocked) {
    throw withCode(modeHint(blocked.kind), 'EMODE');
  }

  if (plan.requiresConfirm && (options.confirm ?? '').trim() !== plan.confirmPhrase) {
    throw withCode(
      `这条语句不可逆（${plan.confirmPhrase}）：确认请把 ${plan.confirmPhrase} 原样填进确认框`,
      'ECONFIRM',
    );
  }

  let snapshot: DbSnapshot | null = null;
  let note = '';

  if (plan.kind === 'ddl' && options.snapshot !== false) {
    try {
      snapshot = await createSnapshot(database);
    } catch (error) {
      note = `执行前的快照没做成：${error instanceof Error ? error.message : String(error)}`;
    }
  }

  const started = Date.now();
  let outcomes: DbStatementOutcome[] = [];
  let result: QueryOutcome | null = null;
  let failure: unknown = null;

  try {
    if (mode === 'browse' || (plan.statements.length === 1 && plan.kind === 'read')) {
      // 浏览档整段走只读事务；单条读也走它，省一条写连接
      result = await queryReadOnly(database, plan.statements.map((item) => item.text).join('; '));
      outcomes = [{ affected: result.rowCount, command: result.command, text: plan.statements[0]?.text.slice(0, 200) ?? '' }];
    } else if (plan.bare) {
      await withBareClient(database, async (client) => {
        const names = typeNamesFor(database, client);
        const collected = await collect(client, plan.statements, started, names);

        outcomes = collected.outcomes;
        result = collected.result;
      });
    } else {
      await withWriteClient(database, async (client) => {
        const names = typeNamesFor(database, client);
        const collected = await collect(client, plan.statements, started, names);

        outcomes = collected.outcomes;
        result = collected.result;
      });
    }
  } catch (error) {
    failure = error;
  }

  const durationMs = Date.now() - started;
  const last = outcomes[outcomes.length - 1];

  try {
    await appendLog({
      affected: last?.affected ?? 0,
      at: new Date().toISOString(),
      command: last?.command ?? '',
      database,
      durationMs,
      kind: plan.kind,
      message: failure instanceof Error ? failure.message : '',
      mode,
      ok: failure === null,
      snapshot: snapshot?.path ?? '',
      sql,
    });
  } catch (error) {
    note = [note, `执行日志没写进去：${error instanceof Error ? error.message : String(error)}`]
      .filter(Boolean)
      .join('；');
  }

  if (failure) {
    // 失败原因原样抛出（错误码保留），日志已记
    throw failure;
  }

  return {
    durationMs,
    kind: plan.kind,
    mode,
    note,
    result,
    snapshot,
    statements: outcomes,
  };
};

/**
 * 终止一个后端会话。
 *
 * @param pid 进程 id
 * @returns 目标是否被终止（`false` = 已经自己结束了）
 */
export const terminateSession = async (pid: number): Promise<boolean> => {
  if (!Number.isInteger(pid) || pid <= 0) {
    throw withCode('pid 不合法', 'EINVAL');
  }

  try {
    const rows = await queryRows<{ terminated: boolean }>(
      MAINTENANCE_DATABASE,
      'select pg_terminate_backend($1) as terminated',
      [pid],
    );

    return rows[0]?.terminated === true;
  } catch (error) {
    if (errorCode(error) === '42501') {
      throw withCode('当前角色没有终止这个会话的权限', 'EFORBIDDEN');
    }

    throw error;
  }
};
