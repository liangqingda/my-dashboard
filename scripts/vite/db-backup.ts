/**
 * 数据库页的「留痕与兜底」：执行日志、DDL 前的快照备份。
 *
 * 都落在仓库外（`~/.config/my-dashboard/`，目录 0700）：
 * - `db-log.jsonl`：每条执行过的语句一行，`log_statement` 是 none，实例日志里翻不到，只能自己记；
 * - `db-backups/<库>-<时间>.dump`：`pg_dump -Fc` 的自定义格式，出事能用 `pg_restore` 捞回来。
 *
 * 备份与写日志都失败不影响正在执行的语句：它们是「事后可追溯」，不是执行的前置条件；
 * 失败原因会随回包带一条 `note`，页面照实显示，不假装备份成功。
 */

import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile, appendFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { DB_CONNECTION } from './db-pool.ts';

const execFileAsync = promisify(execFile);

/** 配置目录：日志与备份都在这里，不进仓库 */
const CONFIG_DIR = path.join(homedir(), '.config', 'my-dashboard');

/** 日志文件 */
const LOG_FILE = path.join(CONFIG_DIR, 'db-log.jsonl');

/** 备份目录 */
const BACKUP_DIR = path.join(CONFIG_DIR, 'db-backups');

/** 日志超过这个体积就只留最后 500 行：单文件无上限等于慢慢漏磁盘 */
const LOG_MAX_BYTES = 2 * 1024 * 1024;

/** 备份超时：本机几十 MB 的库够用 */
const DUMP_TIMEOUT_MS = 120_000;

/** 一条执行记录 */
export type DbLogEntry = {
  /** 执行时刻（ISO） */
  at: string;
  /** 库 */
  database: string;
  /** 语句全文（多句按原样存，用 `; ` 连接） */
  sql: string;
  /** 当时选中的档位 */
  mode: string;
  /** 语句大类 */
  kind: string;
  /** 是否成功 */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 最后一条语句的 command tag */
  command: string;
  /** 影响行数（最后一条语句） */
  affected: number;
  /** 失败原因；成功为空串 */
  message: string;
  /** 这次执行前的快照路径；没备份为空串 */
  snapshot: string;
};

/** 备份结果 */
export type DbSnapshot = {
  /** 落盘路径 */
  path: string;
  /** 文件体积（字节） */
  bytes: number;
};

/** 确保配置目录存在（0700：只有当前用户能进） */
const ensureConfigDir = async (): Promise<void> => {
  await mkdir(BACKUP_DIR, { mode: 0o700, recursive: true });
};

/** 时间戳文件名：`2026-12-14T06-55-12`，冒号在文件名里不友好 */
const stamp = (): string => new Date().toISOString().replace(/[:.]/gu, '-').slice(0, 19);

/** `pg_dump` 路径：环境变量优先，其次 Homebrew 的 18 版，最后交给 PATH */
const pgDumpPath = (): string =>
  process.env.DASHBOARD_PG_DUMP ??
  '/opt/homebrew/opt/postgresql@18/bin/pg_dump';

/**
 * 给一个库做一次 `pg_dump -Fc` 快照。
 *
 * @param database 库名
 * @returns 路径与体积
 * @throws `pg_dump` 不在、超时、连接失败：消息可直接给用户看
 */
export const createSnapshot = async (database: string): Promise<DbSnapshot> => {
  await ensureConfigDir();

  const file = path.join(BACKUP_DIR, `${database}-${stamp()}.dump`);
  const args = [
    '-h',
    DB_CONNECTION.host,
    '-p',
    String(DB_CONNECTION.port),
    '-U',
    DB_CONNECTION.user,
    '-d',
    database,
    '-Fc',
    '-f',
    file,
  ];
  const env = { ...process.env };

  if (DB_CONNECTION.password) {
    env.PGPASSWORD = DB_CONNECTION.password;
  }

  await execFileAsync(pgDumpPath(), args, {
    env,
    maxBuffer: 4 * 1024 * 1024,
    timeout: DUMP_TIMEOUT_MS,
  });

  const info = await stat(file);

  return { bytes: info.size, path: file };
};

/** 把一条记录追加进 JSONL；文件过大时先裁到最近 500 行 */
export const appendLog = async (entry: DbLogEntry): Promise<void> => {
  await ensureConfigDir();

  try {
    const info = await stat(LOG_FILE);

    if (info.size > LOG_MAX_BYTES) {
      const kept = (await readFile(LOG_FILE, 'utf8')).trim().split('\n').slice(-500);

      await writeFile(LOG_FILE, `${kept.join('\n')}\n`, 'utf8');
    }
  } catch {
    // 文件还不存在：第一次写就是创建
  }

  await appendFile(LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
};

/**
 * 读最近的执行记录（新的在前）。
 *
 * @param limit 最多返回几条
 * @returns 记录清单；文件不存在时为空数组
 */
export const readLog = async (limit: number): Promise<DbLogEntry[]> => {
  let text = '';

  try {
    text = await readFile(LOG_FILE, 'utf8');
  } catch {
    return [];
  }

  return text
    .trim()
    .split('\n')
    .filter(Boolean)
    .slice(-limit)
    .reverse()
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as DbLogEntry];
      } catch {
        return [];
      }
    });
};

/**
 * 备份目录路径（页面显示「备份落在这里」用）。
 *
 * @returns 绝对路径
 */
export const backupDirectory = (): string => BACKUP_DIR;
