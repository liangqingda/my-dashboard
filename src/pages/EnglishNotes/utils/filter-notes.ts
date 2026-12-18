/**
 * 列表筛选的纯函数：按关键词、「笔记更新时间」与分类过滤摘要。
 *
 * 关键词只在已取到本页的摘要字段里做大小写不敏感子串匹配（md 相对路径、记录 ID、
 * 文件名、目标知识点），不回服务端重查、也不拉正文；时间口径都用笔记更新时间
 * （`NoteSummary.updatedAt`，由读盘侧解析好）：最近 N 小时 / 天 / 周 / 月按日历单位
 * 回退，指定日期按那一天 00:00–23:59 取整。时间未知（解析不出来）的笔记在时间档位下
 * 一律不出现——没法证明它在范围内，宁可少给也不要给错的；各维度之间是「与」的关系。
 */

import dayjs from 'dayjs';

import { pathMatchesQuery } from '@/utils/path-search';

import type {
  NoteSummary,
  NotesFilterCondition,
  NotesTimeRange,
} from '../types';
import { UNCATEGORIZED_CATEGORY } from '../constants';

import { toNoteTimestamp } from './notes';

/** 时间窗的起止毫秒 */
type TimeWindow = {
  /** 窗口起点（含） */
  start: number;
  /** 窗口终点（含） */
  end: number;
};

/**
 * 按范围算出时间窗；`null` 表示这一档不按时间筛
 * （全部时间，或「指定日期」还没选出一个能解析的日期）。
 */
const buildWindow = (
  range: NotesTimeRange,
  date: string,
): TimeWindow | null => {
  if (range === 'all') {
    return null;
  }

  if (range === 'date') {
    const day = dayjs(date);

    return day.isValid()
      ? { start: day.startOf('day').valueOf(), end: day.endOf('day').valueOf() }
      : null;
  }

  const now = Date.now();

  return { start: dayjs(now).subtract(1, range).valueOf(), end: now };
};

/** 关键词是否命中一条摘要：路径（剥 `notes/` 前缀后归一）、记录 ID、目标知识点任一命中即算，大小写不敏感 */
const matchesKeyword = (note: NoteSummary, query: string): boolean => {
  const pathHit = pathMatchesQuery(note.name, query);

  return (
    pathHit ||
    note.recordId.toLowerCase().includes(query) ||
    note.topic.toLowerCase().includes(query)
  );
};

/** 有没有条件真的生效：决定 header 筛选图标高亮与「没筛到」的文案 */
export const isNotesFilterActive = (
  condition: Pick<NotesFilterCondition, 'date' | 'keyword' | 'range'>,
  categoryNarrowed: boolean,
): boolean =>
  condition.keyword.trim() !== '' ||
  categoryNarrowed ||
  buildWindow(condition.range, condition.date) !== null;

/** 按条件过滤笔记摘要：分类勾满时每项都命中，一个都没勾则筛成空列表 */
export const filterNotes = (
  notes: NoteSummary[],
  condition: NotesFilterCondition,
): NoteSummary[] => {
  const window = buildWindow(condition.range, condition.date);
  const query = condition.keyword.trim().toLowerCase();
  const filteringByKeyword = query !== '';

  /**
   * 真正要比的分类键集合：`UNCATEGORIZED_CATEGORY` 指向「未分类」，
   * 而那些笔记的分类键正是空串——占位值要先换回来；空集合一项都不命中。
   */
  const selectedCategories = new Set(
    condition.categoryKeys.map((key) =>
      key === UNCATEGORIZED_CATEGORY ? '' : key,
    ),
  );

  return notes.filter((note) => {
    if (filteringByKeyword && !matchesKeyword(note, query)) {
      return false;
    }

    if (!selectedCategories.has(note.categoryKey)) {
      return false;
    }

    if (window === null) {
      return true;
    }

    const updatedAt = toNoteTimestamp(note.updatedAt);

    return updatedAt > 0 && updatedAt >= window.start && updatedAt <= window.end;
  });
};
