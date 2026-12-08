/**
 * 把一次操作提交到记录仓库（英语 / 技术两边的写侧共用）。
 *
 * 只 stage 本次涉及的那几个文件，避免把仓库里其它进程的改动一起提交；
 * 提交信息由调用方给（前缀说明操作 + 文件名，正文固定来源说明）；
 * 失败不阻断操作本身，只把原因回传前端。
 */

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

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
 * 这几个路径在仓库里原本就有未提交改动吗。
 *
 * 写侧要在动手之前问一次：仓库里已经有别人（另一个会话、手动编辑）的改动时，
 * 这次操作就不自动提交——一次提交只该包含这次改动，别把邻居的活儿捎上。
 *
 * @param repoDir 记录仓库根目录
 * @param paths 相对仓库根目录的路径
 * @returns 有任何一个路径本来就脏时为 true
 */
export const hasDirtyPaths = async (
  repoDir: string,
  paths: readonly string[],
): Promise<boolean> => {
  const { stdout } = await runGit('git', ['status', '--porcelain', '--', ...paths], {
    cwd: repoDir,
  });

  return stdout.trim().length > 0;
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
export const commitPaths = async (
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
 * 推送记录仓库：没配上游分支时不算失败，明确说明跳过。
 *
 * 只在删除流程里用（见 `commitNoteDeletion`）：手动保存与标熟只提交、不替用户推送，
 * 删除同时改掉了 md 与记录两处文件，删完把这次提交推上去，远端才不会还留着一篇已经不存在的笔记。
 *
 * @param repoDir 记录仓库根目录
 * @returns 是否推成功；失败时带回 git 自己报的第一行原因
 */
export const pushRepo = async (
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