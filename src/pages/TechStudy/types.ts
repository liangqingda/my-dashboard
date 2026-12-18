/**
 * 学习笔记页（`/tech/study`）的类型。
 */

import type { RefObject } from 'react';

import type { SortState } from '@/hooks/useTableSort';
import type { StudyRecord } from '@/utils/study-notes';

/** 表格可排序列：标题、更新时间 */
export type StudySortKey = 'title' | 'updated';

/** 表格排序状态 */
export type StudySort = SortState<StudySortKey>;

/** 表格入参：数据、排序与行交互都由页面给，表格只管列宽与内容 */
export type StudyTableProps = {
  records: StudyRecord[];
  loading: boolean;
  /** 当前筛选或搜索是否生效：空态文案要区分「库里没有」与「筛没了」 */
  filtered: boolean;
  sort: StudySort;
  onSort: (key: StudySortKey) => void;
  onOpen: (record: StudyRecord) => void;
  /** 滚动容器视口：换筛选后把滚动位置拉回顶部 */
  viewportRef: RefObject<HTMLDivElement | null>;
};

/** 筛选面板入参：条件由页面持有，面板只回传改动 */
export type StudyFilterProps = {
  categories: Array<{ key: string; label: string; count: number }>;
  categoryKeys: string[];
  keyword: string;
  onCategoryKeysChange: (keys: string[]) => void;
  onKeywordChange: (keyword: string) => void;
  onReset: () => void;
};
