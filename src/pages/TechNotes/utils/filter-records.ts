/**
 * 技术笔记列表的筛选纯函数：按关键词、「笔记更新时间」与分类过滤记录摘要。
 *
 * 关键词只在索引已下发的摘要字段里做大小写不敏感子串匹配（记录 ID、笔记路径、标题、
 * 结论、分类标题、标签），不拉正文、不回服务端重查；时间口径都用记录来源发布时间
 * （`publishedAt`）：最近 N 小时 / 天 / 周 / 月按日历单位回退，指定日期按那一天
 * 00:00–23:59 取整。时间未知（解析不出来）的记录在时间档位下一律不出现；
 * 各维度之间是「与」的关系。
 */

import dayjs from 'dayjs';

import { pathMatchesQuery } from '@/utils/path-search';
import type { TechRecord } from '@/utils/tech-notes';

import type { NotesFilterCondition, NotesTimeRange } from '../types';

import { categoryLabel } from './notes';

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

/** 一条记录的来源发布时间（ISO 串）转时间戳；解析不出来返回 0 */
const toTimestamp = (publishedAt: string): number => {
  const parsed = Date.parse(publishedAt);

  return Number.isNaN(parsed) ? 0 : parsed;
};

/** 有没有条件真的生效：决定 header 筛选图标高亮与「没筛到」的文案 */
export const isNotesFilterActive = (
  condition: Pick<NotesFilterCondition, 'date' | 'keyword' | 'range'>,
  categoryNarrowed: boolean,
): boolean =>
  condition.keyword.trim() !== '' ||
  categoryNarrowed ||
  buildWindow(condition.range, condition.date) !== null;

/** 按条件过滤记录：没条件生效时原样返回 */
export const filterRecords = (
  records: TechRecord[],
  condition: NotesFilterCondition,
  categoryLabels: Map<string, string>,
): TechRecord[] => {
  /** 分类清单已就绪却一个都没勾：没有分类能命中，直接空列表 */
  if (condition.categoryKeys.length === 0 && categoryLabels.size > 0) {
    return [];
  }

  const window = buildWindow(condition.range, condition.date);
  const query = condition.keyword.trim().toLowerCase();
  const filteringByKeyword = query !== '';
  const selectedCategories = new Set(condition.categoryKeys);

  return records.filter((record) => {
    if (filteringByKeyword) {
      const pathHit = pathMatchesQuery(record.note, query);
      const haystack = [
        record.id,
        record.title,
        record.summary,
        categoryLabel(categoryLabels, record.category),
        ...record.tags,
      ]
        .join(' ')
        .toLowerCase();

      if (!pathHit && !haystack.includes(query)) {
        return false;
      }
    }

    if (!selectedCategories.has(record.category)) {
      return false;
    }

    if (window === null) {
      return true;
    }

    const publishedAt = toTimestamp(record.publishedAt);

    return publishedAt > 0 && publishedAt >= window.start && publishedAt <= window.end;
  });
};
