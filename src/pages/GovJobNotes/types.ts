/**
 * 公考页的类型定义。
 *
 * 数据来源为 learn-gov-job 仓库：笔记索引 `records/gov-job.json`、错题 `errors/errors.json`、
 * 分类清单 `notes/categories.json` 与两处 Markdown 正文；列表只消费摘要，正文按名单独取。
 */

import type { SortState } from '@/hooks/useTableSort';

/** 条目类型：知识点笔记 / 错题 / 练习记录 */
export type GovJobKind = 'note' | 'error' | 'practice';

/** 一个分类：键、中文标题与图标都来自数据仓库的分类清单 */
export type GovJobCategory = {
  key: string;
  name: string;
  /** 分类自带的 emoji，菜单与列标题都用它 */
  icon: string;
};

/** 列表里的一条摘要：正文不随列表下发 */
export type GovJobItem = {
  /** 相对仓库根的路径，如 notes/data-analysis/xxx.md */
  name: string;
  /** 记录 ID，如 data-analysis:xxx */
  id: string;
  kind: GovJobKind;
  categoryKey: string;
  title: string;
  summary: string;
  tags: string[];
  /** 下次复习日期（YYYY-MM-DD）；未排期为 null */
  nextReviewAt: string | null;
  reviewCount: number;
  streak: number;
  lapseCount: number;
  /** 是否已掌握（笔记看 masteredAt，错题看 status） */
  mastered: boolean;
  /** 最近改动时间（ISO 8601） */
  updatedAt: string;
};

/** 一次读取得到的完整快照 */
export type GovJobSnapshot = {
  categories: GovJobCategory[];
  items: GovJobItem[];
};

/** 看板的一列：分类 + 该列条目（沿用表格当前的排序） */
export type GovJobColumn = GovJobCategory & {
  items: GovJobItem[];
};

/** 表格平铺的一行 */
export type GovJobRow = {
  item: GovJobItem;
  categoryLabel: string;
  kindLabel: string;
  nextReviewLabel: string;
  updatedLabel: string;
};

/** 分类键 → 标题 / 图标 / 列顺序，一次算好给看板、表格与筛选共用 */
export type GovJobCategoryMaps = {
  labels: ReadonlyMap<string, string>;
  icons: ReadonlyMap<string, string>;
  orders: ReadonlyMap<string, number>;
};

/** 列表筛选的复习状态档：全部 / 已过期 / 今天到期 / 7 天内到期 / 未排期 */
export type GovJobDue = 'all' | 'overdue' | 'today' | 'week' | 'unscheduled';

/**
 * 筛选面板的条件：关键词 + 分类 + 复习状态。
 * 类型不在条件里——它由标题栏指标切换，见页面 `index.tsx`。
 */
export type GovJobFilterCondition = {
  /** 关键词；空串表示不按关键词筛，匹配标题、摘要、标签与分类名 */
  keyword: string;
  /** 已选分类键；空数组表示全部分类 */
  categoryKeys: string[];
  /** 复习状态档 */
  due: GovJobDue;
};

/** 表格可排序的列 */
export type GovJobSortKey = 'category' | 'nextReview' | 'updated';

/** 表格当前的排序状态 */
export type GovJobSort = SortState<GovJobSortKey>;

/** 取数 hook 暴露的状态与动作 */
export type UseGovJobNotesResult = {
  items: GovJobItem[];
  categories: GovJobCategory[];
  loading: boolean;
  error: string | null;
  /** 手动刷新（显示 loading） */
  refresh: () => void;
  /** 静默刷新，供页面级刷新订阅 */
  reload: () => Promise<void>;
};

/** 筛选 hook 暴露的状态与动作 */
export type UseNotesFilterResult = {
  /** 是否有任一条件生效 */
  active: boolean;
  /** 按当前条件过滤（引用稳定，条件不变就不重建） */
  apply: (items: GovJobItem[]) => GovJobItem[];
  keyword: string;
  setKeyword: (keyword: string) => void;
  categoryKeys: string[];
  setCategoryKeys: (keys: string[]) => void;
  due: GovJobDue;
  setDue: (due: GovJobDue) => void;
  /** 条件复位 */
  reset: () => void;
};

/** 当前打开的那一篇：取正文 / 翻篇 / 刷新 */
export type UseActiveNoteResult = {
  active: GovJobItem | null;
  content: string | null;
  loading: boolean;
  /** 按路径打开一篇 */
  open: (name: string) => void;
  close: () => void;
  refresh: () => Promise<void>;
  /** 在当前作用域里循环切上一篇 / 下一篇；作用域列表由调用方在页面算好后传给 `makeStep` */
  step: (delta: 1 | -1) => void;
  /** 按给定同源列表重算翻篇作用域（看板当前篇所在列等），返回新的翻篇函数 */
  makeStep: (items: GovJobItem[]) => (delta: 1 | -1) => void;
};

/** 接口原始 payload（字段类型未知，需要归一化） */
export type RawSnapshotPayload = {
  categories?: unknown;
  items?: unknown;
};
