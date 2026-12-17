/**
 * 归档 / 取消归档一篇笔记：在记录仓库的 `learning-record-notes/archived/` 与分类目录之间挪 md。
 *
 * 为什么不让中间件自己 `rename`：挪动是记录仓库自己的规则（锁、目标位置是否已有一份、
 * 文件名与分类前缀的对应），由 `skills/take-english-study-notes/scripts/note.py master|restore`
 * 在锁内完成才算数；本项目复制一套移动逻辑迟早和源仓库漂移。
 *
 * 这里只做三件事：拼命令、跑一次 python3、把 stdout 的 JSON 收敛成页面要的形状。
 * 提交仍留在 `english-notes-commit.ts`。
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { isObject } from '../shared/is-object.ts';

import { NOTES_DIR, MASTERED_DIR } from './english-notes-store.ts';
import { NOTE_SCRIPT } from './english-notes-write.ts';

const runPython = promisify(execFile);

/** 脚本最长跑多久：只挪一个文件、抢一把笔记锁，超过这个时间说明仓库被别的进程占着 */
const SCRIPT_TIMEOUT_MS = 15_000;

/** 一次归档状态变更的结果 */
export type NoteMasteryResult = {
  /** 挪动后的位置（相对笔记目录），如 `archived/errors-a.md` 或 `errors/errors-a.md` */
  name: string;
  /** 变更后的状态：true 表示已在归档目录里 */
  mastered: boolean;
  /** 这次真的挪了没有：已经是要的那个状态时为 false，不算失败 */
  moved: boolean;
};

/** 两个方向各自的动作名：报错与提示都用它，避免文案里写死「归档」 */
const ACTION_LABEL: Record<'master' | 'restore', string> = {
  master: '归档',
  restore: '取消归档',
};

/**
 * 脚本失败时带回来的 JSON：`NoteError` 会以 `{ ok: false, error }` 写到 stderr，
 * 读不出来返回 null，交给 stderr 最后一行兜底。
 */
const readFailurePayload = (error: unknown): unknown => {
  if (!isObject(error)) {
    return null;
  }

  for (const stream of [error.stdout, error.stderr]) {
    if (typeof stream !== 'string' || !stream.trim().startsWith('{')) {
      continue;
    }

    try {
      return JSON.parse(stream) as unknown;
    } catch {
      // 这一段不是 JSON（例如带 traceback），换下一段
    }
  }

  return null;
};

/**
 * 把脚本失败的原因翻成一行人话。
 *
 * 脚本的报错是英文（`NoteError` 的原文）；认得出的给中文，认不出的保留原文加前缀。
 *
 * @param error 脚本抛出的错误（带 stdout / stderr / killed）
 * @param mastered 这次想把笔记挪到哪边：决定目标目录在提示里怎么称呼
 */
export const masteryFailureMessage = (
  error: unknown,
  mastered: boolean,
): string => {
  const label = ACTION_LABEL[mastered ? 'master' : 'restore'];
  // 超时不是脚本自己报的错：stderr 可能是空的，先说清是被谁掐断的
  if (isObject(error) && error.killed === true) {
    return `${label}脚本超时（笔记可能正被其它操作占用），请稍后重试`;
  }

  const payload = readFailurePayload(error);
  const message =
    isObject(payload) && typeof payload.error === 'string'
      ? payload.error
      : error instanceof Error
        ? error.message
        : '';

  if (/^[\u4e00-\u9fa5]/u.test(message)) {
    return message;
  }

  if (/^note does not exist/u.test(message)) {
    return '这篇笔记已经不在了';
  }

  if (/already exists$/u.test(message)) {
    return mastered
      ? '归档目录里已经有同名笔记，这次没有改动'
      : '分类目录里已经有同名笔记，这次没有改动';
  }

  if (/exists twice/u.test(message)) {
    return '同一篇笔记同时存在分类目录与归档目录两份，请先删掉其中一份';
  }

  return message ? `${label}失败：${message}` : `${label}这篇笔记失败`;
};

/**
 * 笔记名里的分类前缀：`errors-errors-a.md` 的 `errors`。
 *
 * 归档目录里的文件名保留原分类前缀，取消归档就靠它还原回哪个分类目录。
 */
const categoryOf = (name: string): string =>
  path.basename(name).split('-')[0] ?? '';

/**
 * 让记录仓库的笔记脚本把这篇笔记挪到想要的那一边。
 *
 * @param repoDir 记录仓库根目录
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-a.md` 或 `archived/errors-a.md`
 * @param mastered 想要的状态：true 挪进归档目录，false 挪回分类目录
 * @returns 挪到的新位置与这次是否真的挪了
 * @throws 路径不合法、笔记不存在、目标位置已有一份、脚本不可用：消息可直接给用户看
 */
export const setNoteMastery = async (
  repoDir: string,
  name: string,
  mastered: boolean,
): Promise<NoteMasteryResult> => {
  const command = mastered ? 'master' : 'restore';
  const label = ACTION_LABEL[command];
  const base = path.basename(name);
  const expectedName = mastered
    ? `${MASTERED_DIR}/${base}`
    : `${categoryOf(base)}/${base}`;
  let stdout: string;

  try {
    ({ stdout } = await runPython(
      'python3',
      [NOTE_SCRIPT, command, '--file', `${NOTES_DIR}/${name}`],
      {
        cwd: repoDir,
        env: { ...process.env, LEARN_ENGLISH_REPO_ROOT: repoDir },
        timeout: SCRIPT_TIMEOUT_MS,
      },
    ));
  } catch (error) {
    throw new Error(masteryFailureMessage(error, mastered));
  }

  let payload: unknown;

  try {
    payload = JSON.parse(stdout) as unknown;
  } catch {
    throw new Error(`${label}脚本没有返回可读的结果`);
  }

  if (!isObject(payload)) {
    throw new Error(`${label}脚本没有确认这次移动`);
  }

  // 脚本回显它实际挪到的位置：必须正好是我们算出来的那一份，否则不能当成功收下
  const file = typeof payload.file === 'string' ? payload.file : '';

  if (file !== `${NOTES_DIR}/${expectedName}`) {
    throw new Error(`${label}脚本报告的路径与请求不一致`);
  }

  return { mastered, moved: payload.moved === true, name: expectedName };
};