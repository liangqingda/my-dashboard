/**
 * 标熟一篇笔记：把 md 挪进记录仓库的 `learning-record-notes/mastered/`。
 *
 * 为什么不让中间件自己 `rename`：挪动是记录仓库自己的规则（锁、目标位置是否已有一份、
 * 文件名与分类前缀的对应），由 `skills/take-english-study-notes/scripts/note.py master`
 * 在锁内完成才算数；本项目复制一套移动逻辑迟早和源仓库漂移。
 *
 * 这里只做三件事：拼命令、跑一次 python3、把 stdout 的 JSON 收敛成页面要的形状。
 * 提交仍留在 `english-notes-commit.ts`。
 */

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';

import { NOTES_DIR, MASTERED_DIR } from './english-notes-store.ts';
import { NOTE_SCRIPT } from './english-notes-write.ts';
import { isObject } from './is-object.ts';

const runPython = promisify(execFile);

/** 脚本最长跑多久：只挪一个文件、抢一把笔记锁，超过这个时间说明仓库被别的进程占着 */
const SCRIPT_TIMEOUT_MS = 15_000;

/** 一次标熟的结果 */
export type NoteMasteryResult = {
  /** 挪动后相对笔记目录的路径，如 `mastered/errors-back-west-spacing.md` */
  name: string;
  /** 这次真的挪了没有：已经标熟过再点一次时为 false，不算失败 */
  moved: boolean;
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
 */
export const masterFailureMessage = (error: unknown): string => {
  // 超时不是脚本自己报的错：stderr 可能是空的，先说清是被谁掐断的
  if (isObject(error) && error.killed === true) {
    return '标熟脚本超时（笔记可能正被其它操作占用），请稍后重试';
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
    return '标熟目录里已经有同名笔记，这次没有改动';
  }

  if (/exists twice/u.test(message)) {
    return '同一篇笔记同时存在分类目录与标熟目录两份，请先删掉其中一份';
  }

  return message ? `标熟失败：${message}` : '标熟这篇笔记失败';
};

/**
 * 让记录仓库的笔记脚本把这篇笔记挪进标熟目录。
 *
 * @param repoDir 记录仓库根目录
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-back-west-spacing.md`
 * @returns 挪到的新位置与这次是否真的挪了
 * @throws 路径不合法、笔记不存在、目标位置已有一份、脚本不可用：消息可直接给用户看
 */
export const masterNote = async (
  repoDir: string,
  name: string,
): Promise<NoteMasteryResult> => {
  let stdout: string;

  try {
    ({ stdout } = await runPython(
      'python3',
      [NOTE_SCRIPT, 'master', '--file', `${NOTES_DIR}/${name}`],
      {
        cwd: repoDir,
        env: { ...process.env, LEARN_ENGLISH_REPO_ROOT: repoDir },
        timeout: SCRIPT_TIMEOUT_MS,
      },
    ));
  } catch (error) {
    throw new Error(masterFailureMessage(error));
  }

  let payload: unknown;

  try {
    payload = JSON.parse(stdout) as unknown;
  } catch {
    throw new Error('标熟脚本没有返回可读的结果');
  }

  if (!isObject(payload)) {
    throw new Error('标熟脚本没有确认这次移动');
  }

  // 脚本回显它实际挪到的位置：必须是标熟目录下的同名文件，否则不能当成功收下
  const prefix = `${NOTES_DIR}/${MASTERED_DIR}/`;
  const file = typeof payload.file === 'string' ? payload.file : '';
  const expected = `${prefix}${path.basename(name)}`;

  if (file !== expected) {
    throw new Error('标熟脚本报告的路径与请求不一致');
  }

  return { moved: payload.moved === true, name: `${MASTERED_DIR}/${path.basename(name)}` };
};