/**
 * 学习笔记页（`/tech/study`）的类型。
 */

import type { RefObject } from 'react';

import type { CollectionFolderRowFolder } from '@/components/tables/CollectionFolderRow/types';
import type { SortState } from '@/hooks/useTableSort';
import type { TaggedRowGroup } from '@/utils/grouped-rows';
import type { StudyRecord } from '@/utils/study-notes';

/** 表格可排序列：标题、更新时间 */
export type StudySortKey = 'title' | 'updated';

/** 表格排序状态 */
export type StudySort = SortState<StudySortKey>;

/** 分组显示时的一段：按条目类型（目录 / 笔记）切，段内沿用表格当前的排序 */
export type StudyGroup = TaggedRowGroup<StudyRecord>;

/** 表格入参：数据、排序与行交互都由页面给，表格只管列宽与内容 */
export type StudyTableProps = {
  records: StudyRecord[];
  /** 当前这一层的文件夹（领域 / 目录）：排在笔记行之前，点开进下一层 */
  folders: CollectionFolderRowFolder[];
  /** 文件夹计数单位：与网格文件夹瓦片上的「N 篇」同一份 */
  countUnit: string;
  /** 点文件夹行：进下一层 */
  onOpenFolder: (key: string) => void;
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
