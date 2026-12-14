import type { NoteCategory, NotesTimeRange } from '../types';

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
  /** 已选分类键；勾满等于全部分类，一个都没勾会筛成空列表 */
  categoryKeys: string[];
  /** 可选分类：来自记录仓库的分类清单（页面算好的看板列） */
  categories: NoteCategory[];
  /** 改关键词 */
  onKeywordChange: (keyword: string) => void;
  /** 换时间范围 */
  onRangeChange: (range: NotesTimeRange) => void;
  /** 改指定日期 */
  onDateChange: (date: string) => void;
  /** 换一批已选分类 */
  onCategoryKeysChange: (keys: string[]) => void;
  /** 清空条件 */
  onReset: () => void;
};
