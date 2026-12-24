/**
 * 删除确认层的映射：左下角勾中的 key → 这次删哪一边 / 说明块说什么。
 *
 * 勾选项的语义只在这里解释一次：`NOTE_DELETE_CHOICES` 给两个 choice（Markdown / Record），
 * 弹窗只负责画 checkbox 与把 key 集合带回来，翻成删除范围这件事放在这儿，
 * 免得同一套映射在 `constants` 与页面里各写一遍、日后加第三项时漏改一处。
 */

import type {
  MarkdownPreviewRemove,
  MarkdownPreviewRemoveChoice,
} from '@/components/modals/MarkdownPreviewModal';

import type { NoteDeleteMode } from '../types';

/** 勾中的 key 与删除范围：两个都勾是两边都删，只勾一个就是只删那一个，都没勾则没有范围 */
export const toNoteDeleteMode = (
  checkedKeys: readonly string[],
): NoteDeleteMode | null => {
  const markdown = checkedKeys.includes('markdown');
  const record = checkedKeys.includes('record');

  if (markdown && record) {
    return 'both';
  }

  if (markdown) {
    return 'markdown';
  }

  if (record) {
    return 'record';
  }

  return null;
};

/** 按勾选执行删除：一项都没勾时什么也不做（按钮此时本就不可点，这里是兜底） */
export const runNoteDelete = (
  checkedKeys: readonly string[],
  run: (mode: NoteDeleteMode) => Promise<void>,
): Promise<void> => {
  const mode = toNoteDeleteMode(checkedKeys);

  return mode ? run(mode) : Promise.resolve();
};

/**
 * 按勾选说清这次删什么、留什么；一项都没勾时直说没有可删的。
 *
 * 文案按两边各自的真实作用写：Markdown 是知识点原文（只删它时学习状态还在，
 * 后续复习会把笔记重新生成）；Record 只是学习状态（只删它时笔记还在，
 * 复制笔记路径发给 learn-english 仍能复习这个知识点）。
 */
export const describeNoteDelete = (checkedKeys: readonly string[]): string => {
  const mode = toNoteDeleteMode(checkedKeys);

  if (mode === 'both') {
    return '笔记和学习状态一起清掉：这条知识点退出知识库，笔记也不会再重新生成。';
  }

  if (mode === 'markdown') {
    return '只删笔记，学习状态保留：这条仍会按计划复习，且笔记会在后续复习中重新生成。';
  }

  if (mode === 'record') {
    return '只删学习状态，笔记保留：复制笔记路径到 learn-english project 仍可复习此知识点。';
  }

  return '一项都没勾：没有要删除的内容。';
};

/**
 * 删除确认层左下角的两个勾选项：勾谁删谁，两个都勾就是两边一起删。
 *
 * 只有「笔记原文」与「关联记录」两样都在时才有得选（见 `createNoteRemove`）；
 * 默认只勾 Markdown——「删掉这篇笔记」是常见意图，Record 要删得自己再勾一下。
 */
export const NOTE_DELETE_CHOICES: readonly MarkdownPreviewRemoveChoice[] = [
  {
    defaultChecked: true,
    hint: '原文：讲解、例句和历次复习笔记；路径可复制，粘贴给复习就是一轮练习',
    key: 'markdown',
    label: 'Markdown',
  },
  {
    hint: '学习状态：复习次数、下次复习、是否掌握，不含原文',
    key: 'record',
    label: 'Record',
  },
];

/**
 * 没有关联记录时的说明：这篇只有原文可删，复习计划里本来就没有它。
 *
 * 不能套 `describeNoteDelete` 的 markdown 文案——那句「仍会按计划复习、笔记会重新生成」
 * 只对分类笔记成立，写在只有 md 的过程记录上就是假话。
 */
export const NOTE_DELETE_WITHOUT_RECORD =
  '这篇笔记没有关联的学习记录：只删原文，不进复习计划，删掉也不会重新生成。';

/**
 * 交给预览弹窗的删除能力：勾选项、说明文案与删除范围在这里装配。
 *
 * 有没有关联记录决定这一层长什么样——只有一个可删的东西时不给勾选项，
 * 免得出现一个永远勾不上（或勾了也不起作用）的 checkbox：
 * - 有记录：两个勾选项，说明按勾中的组合现算；
 * - 只有原文（如 `notes/english-output-practice/` 的过程记录）：整块勾选不出现，
 *   说明换成 `NOTE_DELETE_WITHOUT_RECORD`，确认后按 `markdown` 删。
 *
 * @param run 用户确认后真正执行删除（参数是删除范围）
 * @param hasRecord 这篇笔记有没有关联的学习记录（摘要里 `recordId` 非空）
 * @returns 预览弹窗的 `remove` 入参
 */
export const createNoteRemove = (
  run: (mode: NoteDeleteMode) => Promise<void>,
  hasRecord: boolean,
): MarkdownPreviewRemove =>
  hasRecord
    ? {
        choices: NOTE_DELETE_CHOICES,
        confirm: (checkedKeys) => runNoteDelete(checkedKeys, run),
        description: describeNoteDelete,
      }
    : {
        confirm: () => run('markdown'),
        description: NOTE_DELETE_WITHOUT_RECORD,
      };
