/**
 * 英语记录仓库的提交口径：每条提交只 stage 这次涉及的那几个文件。
 *
 * 暂存、判空与失败回滚都在 `repo-commit.ts`（技术侧写索引也用同一份），
 * 这里只定义「保存 / 归档 / 删除各提交哪些路径、标题怎么写」。
 */

import path from 'node:path';

import { commitPaths, pushRepo } from '../shared/repo-commit.ts';
import type { CommitResult } from '../shared/repo-commit.ts';

import { NOTE_EXTENSION, NOTES_DIR } from './english-notes-store.ts';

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
 * 提交一次归档状态变更：一次移动同时涉及旧位置（删除）与新位置（新增），两个路径都要 stage。
 *
 * 不推送：手动保存、归档与取消归档都只在本机留一条提交，删除才替用户推送。
 *
 * @param repoDir 记录仓库根目录
 * @param name 变更前相对路径，如 errors/errors-a.md
 * @param nextName 变更后相对路径，如 archived/errors-a.md
 * @param mastered 变到哪一边：true 是归档，false 是取消归档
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
    `docs(notes): ${mastered ? '归档' : '取消归档'} ${path.basename(name, NOTE_EXTENSION)}`,
    `通过 my-dashboard 的 Markdown 预览弹窗${mastered ? '归档' : '取消归档'}`,
  );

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