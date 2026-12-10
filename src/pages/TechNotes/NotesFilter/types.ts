import type { TechNotesIndex } from '@/utils/tech-notes';

import type { NotesTimeRange } from '../types';

/** 一个时间范围选项：下拉里的一档 */
export type NotesRangeOption = {
  /** 存进 localStorage 的值 */
  value: NotesTimeRange;
  /** 下拉里的档名 */
  label: string;
};

/** 列表筛选面板的入参：条件由页面持有（要持久化），面板只负责展示与回传 */
export type NotesFilterProps = {
  /** 当前关键词；空串表示不按关键词筛 */
  keyword: string;
  /** 当前时间范围 */
  range: NotesTimeRange;
  /** 当前指定日期，`YYYY-MM-DD` */
  date: string;
  /** 已选分类键；空数组表示全部分类 */
  categoryKeys: string[];
  /** 可选分类：来自索引的分类清单 */
  categories: TechNotesIndex['categories'];
  /** 分类组（父组 → 子分类）：把清单收成层级；空数组时全部平铺 */
  groups: TechNotesIndex['groups'];
  /** 改关键词 */
  onKeywordChange: (keyword: string) => void;
  /** 换时间范围 */
  onRangeChange: (range: NotesTimeRange) => void;
  /** 改指定日期（日历回传 Date，hook 内落为 `YYYY-MM-DD`） */
  onDateChange: (date: string | Date) => void;
  /** 换一批已选分类 */
  onCategoryKeysChange: (keys: string[]) => void;
  /** 清空条件 */
  onReset: () => void;
};
