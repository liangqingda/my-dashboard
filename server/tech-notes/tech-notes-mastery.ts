/**
 * 技术笔记的归档 / 取消归档：改 learn-tech 记录上的 `mastered` 标记，再刷新导出的索引。
 *
 * 为什么不让中间件自己改 `records/tech.json`：记录怎么校验、字段怎么归一、锁怎么抢
 * 都是记录仓库自己的规则，由 `skills/solution-notes/scripts/note.py master|restore`
 * 在锁内完成才算数；本项目复制一套写入逻辑迟早和源仓库漂移。
 *
 * 索引必须跟着重建（`scripts/export_index.py`）：dashboard 读的是它，只改 records
 * 会出现「标记写进去了，列表还是旧的」。
 *
 * 提交：动手前先看这两个文件是不是本来就脏。干净才自动提交（一次提交只含这次改动）；
 * 仓库里已经有别的会话 / 手动编辑留下的改动时只写文件、不提交，并把原因带回前端——
 * 不把邻居的活儿捎进这次提交。
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { commitPaths, hasDirtyPaths } from '../shared/repo-commit.ts';
import type { CommitResult } from '../shared/repo-commit.ts';

const runPython = promisify(execFile);

/** 记录仓库里与归档有关的两个文件：一次归档只该动这两处 */
export const TECH_RECORDS_FILE = 'records/tech.json';
export const TECH_INDEX_FILE = path.join('dist', 'tech-notes.index.json');

/** 记录仓库自己的脚本 */
const NOTE_SCRIPT = path.join('skills', 'solution-notes', 'scripts', 'note.py');
const EXPORT_SCRIPT = 'scripts/export_index.py';

/** 脚本最长跑多久：一次只改一条记录 / 重建一份索引，超过说明仓库被别的进程占着 */
const SCRIPT_TIMEOUT_MS = 20_000;

/** 一次归档状态变更的结果 */
export type TechMasteryResult = {
  id: string;
  /** 变更后的状态 */
  mastered: boolean;
  /** 这次真的改了没有：已经是要的那个状态时为 false，不算失败 */
  changed: boolean;
  /** 自动提交结果；没提交时不带 */
  commit?: CommitResult;
  /** 没有自动提交的原因（仓库里本来就有别的改动） */
  commitSkipped?: string;
};

/** 两个方向各自的动作名：报错与提交标题都用它，避免文案里写死「归档」 */
const ACTION_LABEL: Record<'master' | 'restore', string> = {
  master: '归档',
  restore: '取消归档',
};

/** 脚本失败时把可读的原因找出来：优先 stderr 最后一段非空行 */
const failureMessage = (error: unknown, mastered: boolean): string => {
  const label = ACTION_LABEL[mastered ? 'master' : 'restore'];

  if (typeof error === 'object' && error !== null && 'killed' in error && error.killed === true) {
    return `${label}脚本超时（记录仓库可能正被其它操作占用），请稍后重试`;
  }

  const streams: string[] = [];

  if (typeof error === 'object' && error !== null) {
    for (const key of ['stdout', 'stderr'] as const) {
      const value = (error as Record<string, unknown>)[key];

      if (typeof value === 'string') {
        streams.push(value);
      }
    }
  }

  const line = streams
    .join('\n')
    .split('\n')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .at(-1);

  if (line === undefined) {
    return error instanceof Error ? `${label}失败：${error.message}` : `${label}失败`;
  }

  return line.replace(/^❌\s*/u, '');
};

/** 记录 id 的后半段：提交标题里只写知识点名，前缀是分类 */
const stemOf = (id: string): string => {
  const separator = id.indexOf(':');

  return separator >= 0 ? id.slice(separator + 1) : id;
};

/**
 * 归档 / 取消归档一条技术记录。
 *
 * @param repoDir learn-tech 仓库根目录
 * @param id 记录 id，如 `backend:esm-cjs-interop`
 * @param mastered 想要的状态：true 归档，false 取消归档
 * @throws 记录不存在、脚本不可用、索引重建失败：消息可直接给用户看
 */
export const setTechRecordMastery = async (
  repoDir: string,
  id: string,
  mastered: boolean,
): Promise<TechMasteryResult> => {
  const label = ACTION_LABEL[mastered ? 'master' : 'restore'];

  // 提交前先判断：这两个文件本来就脏的话，这次不自动提交
  let commitSkipped: string | undefined;

  try {
    if (await hasDirtyPaths(repoDir, [TECH_RECORDS_FILE, TECH_INDEX_FILE])) {
      commitSkipped = '记录仓库里还有其它未提交改动，这次只写文件、没有提交';
    }
  } catch (error) {
    commitSkipped =
      error instanceof Error
        ? `读不到记录仓库的 git 状态，这次没有自动提交：${error.message}`
        : '读不到记录仓库的 git 状态，这次没有自动提交';
  }

  let stdout: string;

  try {
    ({ stdout } = await runPython(
      'python3',
      [NOTE_SCRIPT, mastered ? 'master' : 'restore', '--id', id],
      { cwd: repoDir, timeout: SCRIPT_TIMEOUT_MS },
    ));
  } catch (error) {
    throw new Error(failureMessage(error, mastered));
  }

  let payload: unknown;

  try {
    payload = JSON.parse(stdout.trim()) as unknown;
  } catch {
    throw new Error(`${label}脚本没有返回可读的结果`);
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('mastered' in payload) ||
    typeof payload.mastered !== 'boolean'
  ) {
    throw new Error(`${label}脚本没有确认这次状态`);
  }

  const changed = 'changed' in payload && payload.changed === true;

  // 已经是要的那个状态：不用重建索引，也没有可提交的内容
  if (!changed) {
    return { changed: false, id, mastered };
  }

  try {
    await runPython('python3', [EXPORT_SCRIPT], {
      cwd: repoDir,
      timeout: SCRIPT_TIMEOUT_MS,
    });
  } catch (error) {
    throw new Error(
      `记录已更新，但重建索引失败：${
        error instanceof Error ? error.message : '未知原因'
      }`,
    );
  }

  if (commitSkipped !== undefined) {
    return { changed, commitSkipped, id, mastered };
  }

  const commit = await commitPaths(
    repoDir,
    [TECH_RECORDS_FILE, TECH_INDEX_FILE],
    `docs(tech-notes): ${label} ${stemOf(id)}`,
    `通过 my-dashboard 的 Markdown 预览弹窗${label}`,
  );

  return { changed, commit, id, mastered };
};