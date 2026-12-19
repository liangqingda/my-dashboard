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

/** 分组依据：分类（`study/` 的一级目录）/ 更新时间（按月） */
export type StudyGroupBasis = 'category' | 'updated';

/** 分组显示时的一段（按分类分组时可能是嵌套段中的一层） */
export type StudyGroup = {
  /** 段键：分类 / 目录路径（如 `study/database/表`）或月份（`2026-12`）；读不出时间是空串 */
  key: string;
  /** 段标题：分类用索引里的中文名，目录细分用目录名，月份写成「2026年12月」 */
  label: string;
  /** 层级：0 是一级（分类 / 月份），目录细分每深一层加一 */
  depth: number;
  /** 这一段的条数：按分类的段含子树内全部笔记，按月的段就是本月的行数 */
  count: number;
  /** 段内直属的行；子段的行在子段里，不在这里重复 */
  rows: StudyRecord[];
  /** 祖先段键：收起任意一层祖先，这一整段（含子段）都不铺 */
  parents: string[];
};

/** 分组切段的入参 */
export type StudyGroupOptions = {
  basis: StudyGroupBasis;
  /** 只在按分类分组时生效：按 `study/<分类>/<目录>/…` 的层级再往下分段 */
  nested: boolean;
};

/** 分组偏好与开合（见 `hooks/useStudyGrouping.ts`） */
export type UseStudyGroupingResult = {
  /** 是否分组展示；关掉就是平铺 */
  grouped: boolean;
  /** 分组依据，默认分类 */
  basis: StudyGroupBasis;
  /** 按分类分组时是否再按目录层级细分 */
  nested: boolean;
  setGrouped: (grouped: boolean) => void;
  setBasis: (basis: StudyGroupBasis) => void;
  setNested: (nested: boolean) => void;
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
