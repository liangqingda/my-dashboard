/**
 * 可排序表头单元格的 props。
 */

import type { SortState } from '@/hooks/useTableSort';

/**
 * 可排序的列标题：给的是整个表头单元格（含 `aria-sort`），不是只给标题文字。
 * 业务表格只决定「哪几列可排、列有多宽」，排序图标与方向语义务必留在这里。
 */
export type SortableThProps<Key extends string> = {
  /** 列标题文字，如「学习顺序」 */
  label: string;
  /** 这一列对应的排序字段 */
  sortKey: Key;
  /** 当前排序状态（哪一列、什么方向） */
  sort: SortState<Key>;
  /** 点击列标题：切到这一列，或同一列上反转方向 */
  onSort: (key: Key) => void;
  /** 列宽等业务增量样式 */
  className?: string;
};
