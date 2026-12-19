/**
 * 正文双链（`[[记录 ID|原文]]`）的打开动作：点开时在候选里按 key 命中，再交出去打开。
 *
 * 四个笔记页（英语 / 技术方案 / 技术笔记 / 公考）只有 key 字段与「打开」要的参数形态不同，
 * 命中这一步是同一份逻辑，写四遍就会出现「这一页能点、那一页点了没反应」这类分叉。
 *
 * **候选是全部笔记，不是屏幕上看得见的那份**：列表筛选（分类 / 关键词 / 类型）只决定展示哪些行，
 * 不改变仓库里有哪些笔记——双链指向被过滤掉的那一篇照样应该能打开，否则用户看到的就是
 * 「点了没反应」。
 */

import type { MarkdownPreviewNoteLink } from '../types';

/**
 * @param candidates 全部笔记（页面持有的全量列表，不是筛选后的可见列表）
 * @param keyOf 这一项的记录 ID（双链里 `[[…]]` 包的就是它）
 * @param open 打开命中的那一项
 * @returns 弹窗正文要的双链动作
 */
export const createNoteLink = <T>(
  candidates: readonly T[],
  keyOf: (item: T) => string,
  open: (item: T) => void,
): MarkdownPreviewNoteLink => ({
  onOpen: (target) => {
    const hit = candidates.find((item) => keyOf(item) === target);

    if (hit !== undefined) {
      open(hit);
    }
  },
});
