/**
 * 技术笔记列表的筛选条件（关键词 + 时间范围 + 指定日期 + 分类）。
 *
 * 条件记在 localStorage 里：刷新页面重新进入仍沿用上次的选择；
 * 筛选本身是纯函数（见 `utils/filter-records`），这里只管状态、持久化与「没条件就不筛」。
 */

import { useCallback } from 'react';
import dayjs from 'dayjs';

import { useStoredState } from '@/hooks/useStoredState';
import type { TechRecord } from '@/utils/tech-notes';

import {
  NOTES_FILTER_CATEGORY_STORAGE_KEY,
  NOTES_FILTER_DATE_STORAGE_KEY,
  NOTES_FILTER_KEYWORD_STORAGE_KEY,
  NOTES_FILTER_RANGE_CODEC,
  NOTES_FILTER_RANGE_STORAGE_KEY,
  TEXT_CODEC,
} from '../constants';
import { filterRecords, isNotesFilterActive } from '../utils/filter-records';
import type { NotesTimeRange, UseNotesFilterResult } from '../types';

export const useNotesFilter = (
  categoryLabels: Map<string, string>,
): UseNotesFilterResult => {
  const [keyword, setKeyword] = useStoredState<string>(
    NOTES_FILTER_KEYWORD_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [range, setRangeState] = useStoredState<NotesTimeRange>(
    NOTES_FILTER_RANGE_STORAGE_KEY,
    NOTES_FILTER_RANGE_CODEC,
  );
  const [date, setDateState] = useStoredState<string>(
    NOTES_FILTER_DATE_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [categoryKey, setCategoryKey] = useStoredState<string>(
    NOTES_FILTER_CATEGORY_STORAGE_KEY,
    TEXT_CODEC,
  );

  /** 日历回传的是 Date；落存储统一存 `YYYY-MM-DD` */
  const setDate = useCallback(
    (next: string | Date) =>
      setDateState(typeof next === 'string' ? next : dayjs(next).format('YYYY-MM-DD')),
    [setDateState],
  );

  const setRange = useCallback(
    (next: NotesTimeRange) => {
      setRangeState(next);

      // 切到「指定日期」时先落到今天：日历一出现就有选中值，不会停在一个空输入上
      if (next === 'date' && date === '') {
        setDateState(dayjs().format('YYYY-MM-DD'));
      }
    },
    [date, setDateState, setRangeState],
  );

  const active = isNotesFilterActive({ categoryKey, date, keyword, range });

  const apply = useCallback(
    (records: TechRecord[]) =>
      filterRecords(
        records,
        { categoryKey, date, keyword, range },
        categoryLabels,
      ),
    [categoryKey, categoryLabels, date, keyword, range],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setRangeState('all');
    setDateState('');
    setCategoryKey('');
  }, [setCategoryKey, setDateState, setKeyword, setRangeState]);

  return {
    active,
    apply,
    categoryKey,
    date,
    keyword,
    range,
    reset,
    setCategoryKey,
    setDate,
    setKeyword,
    setRange,
  };
};
