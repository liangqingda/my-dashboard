/**
 * 英语笔记的双链打开动作：正文里点 `[[记录ID|原文]]` 之后开哪一篇。
 *
 * 主预览与引用层各要一份同一个口径（按当前看得见的那份摘要命中记录 ID），
 * 写两遍就会出现「页面上能开、引用层里点不动」这类分叉，所以收在这里一份。
 */

import type { MarkdownPreviewNoteLink } from '@/components/modals/MarkdownPreviewModal';

import type { NoteSummary } from '../types';

/**
 * 按记录 ID 在当前摘要里找那一篇，交 `open` 打开。
 * 未命中不动作——可见范围之外的笔记不在这份列表里。
 *
 * @param notes 当前看得见的那份摘要（页面列表 / 引用层同一份）
 * @param open 打开命中的那一篇
 * @returns 弹窗正文要的双链动作
 */
export const createNoteLink = (
  notes: NoteSummary[],
  open: (name: string) => void,
): MarkdownPreviewNoteLink => ({
  onOpen: (target) => {
    const targetNote = notes.find((note) => note.recordId === target);

    if (targetNote !== undefined) {
      open(targetNote.name);
    }
  },
});
