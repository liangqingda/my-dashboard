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

/** 分组显示时的一段（可能是嵌套段中的一层） */
export type StudyGroup = {
  /** 段键：分类 / 目录路径（如 `study/database/表`） */
  key: string;
  /** 段标题：分类用索引里的中文名，目录细分用目录名 */
  label: string;
  /** 层级：0 是一级分类段，目录再往下每深一层加一 */
  depth: number;
  /** 这一段的条数：含子树内全部笔记 */
  count: number;
  /** 段内直属的行；子段的行在子段里，不在这里重复 */
  rows: StudyRecord[];
  /** 祖先段键：收起任意一层祖先，这一整段（含子段）都不铺 */
  parents: string[];
};

/** 分组偏好与开合（见 `hooks/useStudyGrouping.ts`） */
export type UseStudyGroupingResult = {
  /** 是否分组展示；关掉就是平铺 */
  grouped: boolean;
  setGrouped: (grouped: boolean) => void;
};

/** 表格入参：数据、排序与行交互都由页面给，表格只管列宽与内容 */
export type StudyTableProps = {
  records: StudyRecord[];
  /** 分组显示时的段（已滤掉收起祖先下的段）；null 表示平铺 */
  groups: StudyGroup[] | null;
  /** 已收起的段键（会话内状态，归页面持有） */
  collapsedGroups: ReadonlySet<string>;
  /** 点段头切换这一段展开 / 收起 */
  onToggleGroup: (key: string) => void;
  /** 分组后分类已由段头表达，分类列整列收起 */
  hideCategory: boolean;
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
