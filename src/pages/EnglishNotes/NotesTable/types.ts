/**
 * 表格平铺视图的 props。
 */

import type { NoteRow, NoteRowGroup, NoteSortKey, NotesSort } from '../types';

/** 表格平铺视图的入参 */
export type NotesTableProps = {
  /** 摊平后的行，已按 `sort` 排好序 */
  rows: NoteRow[];
  /** 分组显示时的分段（段序跟随当前表头排序、已归档固定最后）；不分组时为 null，按 `rows` 平铺 */
  groups: NoteRowGroup[] | null;
  /** 已收起的段键（会话内状态，归页面持有）：段头据此换箭头，段内行不渲染 */
  collapsedGroups: ReadonlySet<string>;
  /** 点段头切换这一段展开 / 收起 */
  onToggleGroup: (key: string) => void;
  /** 当前排序状态 */
  sort: NotesSort;
  /** 点击可排序的列标题 */
  onSort: (key: NoteSortKey) => void;
  /** 是否正在读取：首屏计数未出前不报 0 */
  loading: boolean;
  /** 列表筛选是否生效：生效时空态说「没有符合条件的笔记」 */
  filtered?: boolean;
  /** 整篇预览已经在程序坞里的笔记键（相对路径）：行尾那颗按钮据此换去向 */
  dockedNoteKeys: ReadonlySet<string>;
  /** 打开某一篇笔记的预览 */
  onOpen: (name: string) => Promise<void>;
  /** 加入 / 移出程序坞 */
  onToggleDock: (name: string, sourceEl: HTMLElement | null) => void;
};
