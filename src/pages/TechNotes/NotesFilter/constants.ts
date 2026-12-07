import type { NotesRangeOption } from './types';

/** 时间范围的六档：顺序即展示顺序，口径都是「按笔记更新时间」 */
export const RANGE_OPTIONS: NotesRangeOption[] = [
  {
    value: 'all',
    label: '全部时间',
  },
  {
    value: 'hour',
    label: '最近 1 小时',
  },
  {
    value: 'day',
    label: '最近 1 天',
  },
  {
    value: 'week',
    label: '最近 1 周',
  },
  {
    value: 'month',
    label: '最近 1 个月',
  },
  {
    value: 'date',
    label: '指定日期',
  },
];

/** 下拉里只放档名 */
export const RANGE_SELECT_DATA = RANGE_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));
