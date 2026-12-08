/**
 * 把一次操作提交到记录仓库。
 *
 * 只 stage 本次涉及的那几个文件，避免把仓库里其它进程的改动一起提交；
 * 提交信息半固定（前缀说明操作 + 文件名，正文固定来源说明）；
 * 失败不阻断操作本身，只把原因回传前端。
 */

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

import { NOTE_EXTENSION, NOTES_DIR } from './english-notes-store.js';

const runGit = promisify(execFile);

/** 提交结果：失败不阻断保存 / 删除，原样把原因带回前端 */
export type CommitResult = {
  /** 提交短 hash */
  hash?: string;
  /** 提交标题 */
  subject?: string;
  /** 提交失败原因 */
  error?: string;
  /** 删除后是否推送成功（只在删除流程里给） */
  pushed?: boolean;
  /** 没有推送成的原因：没配上游分支，或 git push 自己报的错 */
  pushError?: string;
};

/** 读取错误对象上的 stdout / stderr 文本 */
const readField = (value: object, key: string): string => {
  if (!(key in value)) {
    return '';
  }

  const field = (value as Record<string, unknown>)[key];

  return typeof field === 'string' ? field : '';
};

/** 取 git 命令的全部输出（git 会把提示写到 stdout，不能只看 stderr） */
const gitOutput = (error: unknown): string =>
  typeof error === 'object' && error !== null
    ? [readField(error, 'stdout'), readField(error, 'stderr')].join('\n')
    : '';

/** 取消息的第一段非空行，用作给用户看的失败原因 */
const firstLine = (text: string, fallback: string): string =>
  text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0) ?? fallback;

/**
 * 本次真正能交给 git 的路径：还在盘上的，或还在索引里（删除 / 移动的旧侧要靠它记账）。
 *
 * 两边都不在的路径（上一次已经挪走并提交过、这次又按旧路径来）留给 `git add` 只会换来
 * 一句 `pathspec … did not match any files`，那是「没什么可提交」，不是提交失败。
 *
 * @param repoDir 记录仓库根目录
 * @param paths 调用方给的相对路径
 * @returns 过滤后的路径
 */
const commitTargets = async (
  repoDir: string,
  paths: readonly string[],
): Promise<string[]> => {
  let tracked = '';

  try {
    const { stdout } = await runGit('git', ['ls-files', '--', ...paths], {
      cwd: repoDir,
    });

    tracked = stdout;
  } catch {
    // 索引读不到时只按磁盘判断：宁可少 stage 一条，也不让整个提交失败
  }

  const inIndex = new Set(
    tracked
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0),
  );

  return paths.filter(
    (file) => inIndex.has(file) || existsSync(path.join(repoDir, file)),
  );
};

/**
 * 只提交这几个路径：`git add -A` 带 pathspec，提交也带 pathspec。
 *
 * 所有提交都走这里：暂存、判空（没有实际变化就不产生空提交）、失败后把这几条从
 * 暂存区撤掉。调用方只给「提交哪几个路径」与「标题 / 正文写什么」。
 *
 * @param repoDir 记录仓库根目录
 * @param paths 相对仓库根目录的路径（移动与删除的旧路径也照给，`git add -A` 会把它记进暂存区）
 * @param subject 提交标题
 * @param body 提交正文（固定来源说明）
 */
const commitPaths = async (
  repoDir: string,
  paths: readonly string[],
  subject: string,
  body: string,
): Promise<CommitResult> => {
  const targets = await commitTargets(repoDir, paths);

  if (targets.length === 0) {
    return {};
  }

  try {
    await runGit('git', ['add', '-A', '--', ...targets], { cwd: repoDir });

    // 内容没有实际变化时不产生空提交
    const { stdout: staged } = await runGit(
      'git',
      ['diff', '--cached', '--name-only', '--', ...targets],
      { cwd: repoDir },
    );

    if (!staged.trim()) {
      return {};
    }

    await runGit(
      'git',
      ['commit', '-m', subject, '-m', body, '--', ...targets],
      { cwd: repoDir },
    );

    const { stdout } = await runGit('git', ['log', '-1', '--format=%h'], {
      cwd: repoDir,
    });

    return { hash: stdout.trim(), subject };
  } catch (error) {
    const output = gitOutput(error);

    if (output.includes('nothing to commit')) {
      return {};
    }

    // 提交没成功就把这几条从暂存区撤掉，别给用户留脏 index
    try {
      await runGit('git', ['reset', '-q', '--', ...targets], { cwd: repoDir });
    } catch {
      // 撤暂存失败也不影响保存结果，只是 index 会留着这些改动
    }

    return { error: firstLine(output, '提交失败') };
  }
};

/**
 * 提交一次编辑：只含这一篇 md。
 *
 * @param repoDir 记录仓库根目录
 * @param name 笔记相对路径，如 errors/errors-a.md
 */
export const commitNote = async (
  repoDir: string,
  name: string,
): Promise<CommitResult> =>
  commitPaths(
    repoDir,
    [`${NOTES_DIR}/${name}`],
    `docs(notes): 手动编辑 ${path.basename(name, NOTE_EXTENSION)}`,
    '通过 my-dashboard 的 Markdown 预览弹窗保存',
  );

/**
 * 提交一次标熟状态变更：一次移动同时涉及旧位置（删除）与新位置（新增），两个路径都要 stage。
 *
 * 不推送：手动保存、标熟与取消标熟都只在本机留一条提交，删除才替用户推送。
 *
 * @param repoDir 记录仓库根目录
 * @param name 变更前相对路径，如 errors/errors-a.md
 * @param nextName 变更后相对路径，如 mastered/errors-a.md
 * @param mastered 变到哪一边：true 是标熟，false 是取消标熟
 */
export const commitNoteMastery = async (
  repoDir: string,
  name: string,
  nextName: string,
  mastered: boolean,
): Promise<CommitResult> =>
  commitPaths(
    repoDir,
    [`${NOTES_DIR}/${name}`, `${NOTES_DIR}/${nextName}`],
    `docs(notes): ${mastered ? '标熟' : '取消标熟'} ${path.basename(name, NOTE_EXTENSION)}`,
    `通过 my-dashboard 的 Markdown 预览弹窗${mastered ? '标熟' : '取消标熟'}`,
  );

/**
 * 推送记录仓库：没配上游分支时不算失败，明确说明跳过。
 *
 * 只在删除流程里用（见 `commitNoteDeletion`）：手动保存与标熟只提交、不替用户推送，
 * 删除同时改掉了 md 与记录两处文件，删完把这次提交推上去，远端才不会还留着一篇已经不存在的笔记。
 *
 * @param repoDir 记录仓库根目录
 * @returns 是否推成功；失败时带回 git 自己报的第一行原因
 */
const pushRepo = async (
  repoDir: string,
): Promise<{ pushed: boolean; pushError?: string }> => {
  try {
    await runGit(
      'git',
      ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'],
      { cwd: repoDir },
    );
  } catch {
    return { pushed: false, pushError: '没有配置上游分支，已跳过推送' };
  }

  try {
    await runGit('git', ['push'], { cwd: repoDir });

    return { pushed: true };
  } catch (error) {
    return { pushed: false, pushError: firstLine(gitOutput(error), '推送失败') };
  }
};

/**
 * 提交一次删除：笔记 md 与它的记录文件一起提交，提交完再推送。
 *
 * - md 已经被删掉，`git add -A -- 路径` 会把这次删除记进暂存区；
 * - 带 pathspec 提交：只提交这两个文件，不把 index 里别的预暂存改动捎上；
 * - 提交成功才推送；没有可提交内容时不产生空提交，也不推空；
 * - 失败不阻断删除本身（文件已经删掉了），只把原因回传前端。
 *
 * @param repoDir 记录仓库根目录
 * @param name 笔记相对路径，如 errors/errors-a.md
 * @param recordFile 记录文件相对仓库根目录的路径；这次没删到记录时不传
 * @param options `noteDeleted` 为假表示只删了记录（md 还在）：不 stage md，提交标题按「记录」写
 */
export const commitNoteDeletion = async (
  repoDir: string,
  name: string,
  recordFile?: string,
  { noteDeleted = true }: { noteDeleted?: boolean } = {},
): Promise<CommitResult> => {
  const stem = path.basename(name, NOTE_EXTENSION);
  const paths = [
    ...(noteDeleted ? [`${NOTES_DIR}/${name}`] : []),
    ...(recordFile ? [recordFile] : []),
  ];
  const result = await commitPaths(
    repoDir,
    paths,
    noteDeleted
      ? `docs(notes): 删除 ${stem}`
      : `docs(records): 删除 ${stem} 的学习记录`,
    '通过 my-dashboard 的 Markdown 预览弹窗删除',
  );

  // 没有提交（没改动或提交失败）就不推
  if (result.hash === undefined) {
    return result;
  }

  return { ...result, ...(await pushRepo(repoDir)) };
};

/**
 * 提交一次记录删除并推送。
 *
 * 记录仓库的提交约定是 `[records]: …`（只动 `learning-records/` 或
 * `mastered-learning-records/` 时用这个前缀），所以这里不再沿用笔记那边的 `docs(...)`。
 * 只 stage 被脚本改掉的那份记录文件；笔记文件没动（`delete-record` 不删笔记），不参与提交。
 *
 * @param repoDir 记录仓库根目录
 * @param recordFile 记录文件相对仓库根目录的路径，如 `learning-records/grammar.json`
 * @param id 记录 ID，只用于拼提交标题里的知识点名
 */
export const commitRecordDeletion = async (
  repoDir: string,
  recordFile: string,
  id: string,
): Promise<CommitResult> => {
  const separator = id.indexOf(':');
  const stem = separator >= 0 ? id.slice(separator + 1) : id;
  const result = await commitPaths(
    repoDir,
    [recordFile],
    `[records]: 删除 ${stem}`,
    '通过 my-dashboard 的知识库删除',
  );

  if (result.hash === undefined) {
    return result;
  }

  return { ...result, ...(await pushRepo(repoDir)) };
};