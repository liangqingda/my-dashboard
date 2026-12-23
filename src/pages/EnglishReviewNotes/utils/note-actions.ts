/**
 * 英语笔记的写操作与提示：页面预览与程序坞 Markdown 窗共用。
 *
 * 保存与删除都可能是「部分成功」（md 写了但提交失败、md 删了但记录没删成），
 * 提示文案必须说清哪一步成了、哪一步没成，不能只报一句「已删除」。
 */

import { notify } from '@/utils/notify';

import type {
  DeletedNoteResult,
  NoteMasteryResult,
  NoteDeleteMode,
} from '../types';

import {
  deleteEnglishNote,
  setEnglishNoteMastery,
  saveEnglishNote,
} from './notes-api';

/** 删除结果的第一段：这一篇删掉了什么 / 留住了什么 */
const describeDeletedHead = ({
  noteDeleted,
  recordDeleted,
  recordError,
  recordKept,
}: DeletedNoteResult): string => {
  if (recordKept) {
    return '笔记已删除，学习记录已保留';
  }

  if (noteDeleted && recordDeleted) {
    return '笔记与学习记录已删除';
  }

  if (noteDeleted) {
    return recordError
      ? `笔记已删除，但学习记录删除失败：${recordError}`
      : '笔记已删除（没有找到对应的学习记录）';
  }

  if (recordDeleted) {
    return '学习记录已删除，笔记保留';
  }

  return '没有删除任何内容';
};

/** 删除结果的后一段：提交 / 推送到了哪一步；没提交就没有这一段 */
const describeDeletedCommit = ({
  commitError,
  commitHash,
  pushError,
}: DeletedNoteResult): string[] => {
  if (commitError) {
    return [`自动提交失败：${commitError}`];
  }

  if (!commitHash) {
    return [];
  }

  return [
    `已提交 ${commitHash}`,
    pushError ? `未推送：${pushError}` : '已推送到远端',
  ];
};

/** 提示的颜色：记录没删成是错误，提交 / 推送没成是警告，其余算成功 */
const describeDeletedColor = ({
  recordError,
  commitError,
  pushError,
}: DeletedNoteResult): string => {
  if (recordError) {
    return 'red';
  }

  return commitError || pushError ? 'orange' : 'teal';
};

/** 删除成功的提示：说清删了什么、提交推送到哪一步 */
const describeDeleted = (
  result: DeletedNoteResult,
): {
  message: string;
  color: string;
} => ({
  color: describeDeletedColor(result),
  message: [describeDeletedHead(result), ...describeDeletedCommit(result)].join(
    '；',
  ),
});

/**
 * 删一篇笔记并弹结果提示。
 *
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-a.md`
 * @param mode 删除范围：两边都删 / 只删 Markdown / 只删记录
 * @returns 接口原始结果，由调用方决定关窗与列表摘除
 */
export const deleteEnglishNoteWithNotice = async (
  name: string,
  mode: NoteDeleteMode = 'both',
): Promise<DeletedNoteResult> => {
  const deleted = await deleteEnglishNote(name, mode);
  const { color, message } = describeDeleted(deleted);

  notify({ color, message, title: '已删除' });

  return deleted;
};

/**
 * 保存一篇笔记，并把「自动提交失败」收成弹窗可展示的 notice。
 *
 * @returns 只有提交失败时带 notice；保存接口失败仍由调用方抛出
 */
export const saveEnglishNoteWithCommitNotice = async (
  name: string,
  content: string,
  original: string,
): Promise<{ notice?: string }> => {
  const saved = await saveEnglishNote(name, content, original);

  return saved.commitError
    ? { notice: `自动提交失败：${saved.commitError}` }
    : {};
};

/**
 * 归档 / 取消归档一篇笔记并弹结果提示：说清挪没挪、提交到了哪一步。
 *
 * 两个方向共用这一条提示：成功后提示里直接给出新位置，用户看得到文件去了哪；
 * 提交失败不算操作失败——文件已经挪到位，只是没进 git，按警告色提示。
 *
 * @param name 笔记相对笔记目录的路径，如 `errors/errors-a.md`
 * @param mastered 想要的状态：true 归档，false 挪回分类目录
 * @returns 接口原始结果，由调用方决定关窗与列表重取
 */
export const setNoteMasteryWithNotice = async (
  name: string,
  mastered: boolean,
): Promise<NoteMasteryResult> => {
  const result = await setEnglishNoteMastery(name, mastered);

  /** 结果那一句：挪动了就给新位置，没挪动就说明它本来就在那儿 */
  const head = ((): string => {
    if (mastered) {
      return result.moved
        ? `已归档，笔记挪进 ${result.name}`
        : '这一篇原本就在归档里';
    }

    return result.moved
      ? `已取消归档，笔记挪回 ${result.name}`
      : '这一篇原本就在分类目录里';
  })();

  /** 提交那一句：没提交（无可提交内容）就不多说一句 */
  const commitLine = ((): string => {
    if (result.commitError) {
      return `自动提交失败：${result.commitError}`;
    }

    return result.commitHash ? `已提交 ${result.commitHash}` : '';
  })();

  notify({
    color: result.commitError ? 'orange' : 'teal',
    message: commitLine === '' ? head : `${head}；${commitLine}`,
    title: mastered ? '已归档' : '已取消归档',
  });

  return result;
};
