/**
 * 看板单行的 props。
 */

import type { NoteSummary } from '../../types';

/** 列表单行的入参 */
export type NoteItemProps = {
  /** 这一篇笔记的摘要 */
  note: NoteSummary;
  /** 所属列的分类键（分组显示时「已归档」列是 `mastered`）：用来判断要不要在行上补「已归档」标记 */
  category: string;
  /** 这一篇的整篇预览已经在置物架里：置物架那颗按钮换成「从置物架移除」 */
  shelved: boolean;
  /** 打开预览 */
  onOpen: (name: string) => Promise<void>;
  /** 加入 / 移出置物架；`sourceEl` 是按钮本体，用作飞入动画的起点 */
  onToggleShelf: (name: string, sourceEl: HTMLElement | null) => void;
};
