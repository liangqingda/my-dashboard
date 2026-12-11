/**
 * 技术笔记模块的类型定义。
 * 数据来源为 learn-tech 仓库导出的索引（`dist/tech-notes.index.json`），
 * 正文按笔记路径按需取；字段口径归记录仓库的 `export_index.py`。
 */

import type { SortState } from '@/hooks/useTableSort';
import type { TechNotesIndex, TechRecord } from '@/utils/tech-notes';

/** 取数 hook 的返回 */
/** 技术笔记取数 hook 的返回（预留，当前页面直接消费 records / categories / groups） */
export type UseTechNotesResult = {
  records: TechRecord[];
  categories: TechNotesIndex['categories'];
  /** 分类组（父组 → 子分类）；筛选面板按它把清单收成层级 */
  groups: TechNotesIndex['groups'];
  loading: boolean;
  error: string | null;
  /** 手动刷新（显示 loading） */
  refresh: () => void;
  /** 静默刷新，供页面级刷新订阅 */
  reload: () => Promise<void>;
};

/**
 * 列表筛选的时间范围：全部时间 / 最近 1 小时 / 最近 1 天 / 最近 1 周 /
 * 最近 1 个月 / 指定某一天。口径都按笔记更新时间算。
 */
export type NotesTimeRange = 'all' | 'hour' | 'day' | 'week' | 'month' | 'date';

/** 列表筛选条件：关键词 + 时间范围 + 指定日期 + 分类 */
export type NotesFilterCondition = {
  /** 关键词；空串表示不按关键词筛，匹配标题 / 结论 / 分类 / 标签 */
  keyword: string;
  /** 时间范围 */
  range: NotesTimeRange;
  /** 指定日期，`YYYY-MM-DD`；只有 `range === 'date'` 时参与筛选 */
  date: string;
  /** 已选分类键；空数组表示全部分类 */
  categoryKeys: string[];
};

/** 分组显示时的一段：段键、段标题与段内的行（段内沿用表格当前的排序） */
export type RecordGroup = {
  /** 段键：分类键；清单里没声明的分类用自身键，没有分类的记录是空串 */
  key: string;
  /** 段标题：分类清单里的中文名；没声明时回落记录里的分类名，空分类回落「未分类」 */
  label: string;
  /** 段内的行 */
  rows: TechRecord[];
};

/** 表格可排序的列：学习顺序 / 更新时间 */
export type TechSortKey = 'order' | 'updated';

/** 表格当前的排序状态：哪一列、什么方向（切换规则见 `@/hooks/useTableSort`） */
export type TechSort = SortState<TechSortKey>;

/** 分组显示偏好（见 `hooks/useNotesGrouped.ts`） */
export type UseNotesGroupedResult = {
  /** 是否按分类分组展示 */
  grouped: boolean;
  /** 开合分组显示（写回 localStorage） */
  setGrouped: (grouped: boolean) => void;
};

/** 列表筛选 hook 暴露的状态与动作（见 `hooks/useNotesFilter.ts`） */
export type UseNotesFilterResult = {
  /** 当前关键词；空串表示不按关键词筛 */
  keyword: string;
  /** 当前时间范围 */
  range: NotesTimeRange;
  /** 当前指定日期 */
  date: string;
  /** 已选分类键；空数组表示全部分类 */
  categoryKeys: string[];
  /** 是否有条件生效（决定 header 筛选图标的高亮与空结果文案） */
  active: boolean;
  /** 改关键词（写回 localStorage） */
  setKeyword: (keyword: string) => void;
  /** 改时间范围（写回 localStorage；切到「指定日期」时补上今天的日期） */
  setRange: (range: NotesTimeRange) => void;
  /** 改指定日期（写回 localStorage；日历回传 Date，内部落为 `YYYY-MM-DD`） */
  setDate: (date: string | Date) => void;
  /** 换一批已选分类（写回 localStorage） */
  setCategoryKeys: (keys: string[]) => void;
  /** 清空条件：回到「无关键词 + 全部时间 + 全部分类」 */
  reset: () => void;
  /** 按当前条件过滤记录：没条件时原样返回 */
  apply: (records: TechRecord[]) => TechRecord[];
};
