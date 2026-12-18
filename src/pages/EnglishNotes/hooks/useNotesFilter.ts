/**
 * 英语列表的筛选条件（关键词 + 时间范围 + 指定日期 + 分类）。
 *
 * 条件记在 localStorage 里：刷新页面重新进入仍沿用上次的选择；
 * 筛选本身是纯函数（见 `utils/filter-notes`），这里只管状态、持久化与「没条件就不筛」。
 * 与预览弹窗里的正文筛选（`hooks/useNoteFilter`）互不相干：一个筛列表，一个筛正文。
 *
 * 关键词命中 md 相对路径、记录 ID、文件名与目标知识点（大小写不敏感子串，口径见纯函数）。
 *
 * 分类是多选：勾满等于不按分类筛，一个都没勾会筛成空列表；第一次取到分类清单
 * 且存储里没写过时默认全选（见 `isCheckSelectionNarrowed` 的口径）。
 */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import dayjs from 'dayjs';

import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import { useStoredState } from '@/hooks/useStoredState';
import { readStoredString } from '@/utils/local-storage';

import type { NoteSummary, NotesTimeRange, UseNotesFilterResult } from '../types';
import {
  CATEGORY_KEYS_CODEC,
  NOTES_FILTER_CATEGORY_STORAGE_KEY,
  NOTES_FILTER_DATE_STORAGE_KEY,
  NOTES_FILTER_KEYWORD_STORAGE_KEY,
  NOTES_FILTER_RANGE_CODEC,
  NOTES_FILTER_RANGE_STORAGE_KEY,
  TEXT_CODEC,
} from '../constants';
import { filterNotes, isNotesFilterActive } from '../utils/filter-notes';

export const useNotesFilter = (
  allCategoryKeys: string[],
): UseNotesFilterResult => {
  const [keyword, setKeyword] = useStoredState<string>(
    NOTES_FILTER_KEYWORD_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [range, setRangeState] = useStoredState<NotesTimeRange>(
    NOTES_FILTER_RANGE_STORAGE_KEY,
    NOTES_FILTER_RANGE_CODEC,
  );
  const [date, setDate] = useStoredState<string>(
    NOTES_FILTER_DATE_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [categoryKeys, setCategoryKeys] = useStoredState<string[]>(
    NOTES_FILTER_CATEGORY_STORAGE_KEY,
    CATEGORY_KEYS_CODEC,
  );

  const setRange = useCallback(
    (next: NotesTimeRange) => {
      setRangeState(next);

      // 切到「指定日期」时先落到今天：日历一出现就有选中值，不会停在一个空输入上
      if (next === 'date' && date === '') {
        setDate(dayjs().format('YYYY-MM-DD'));
      }
    },
    [date, setDate, setRangeState],
  );

  /**
   * 第一次拿到分类清单时默认全选；用户主动清空过（存的就是 `[]`）就不再自动补。
   * 没写过、写坏了、或旧单选时代存的单个键（不是 JSON 数组）都按「没写过」补全选，
   * 不让列表首载空着。
   */
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || allCategoryKeys.length === 0) {
      return;
    }

    initialized.current = true;

    const raw = readStoredString(NOTES_FILTER_CATEGORY_STORAGE_KEY);
    let storedIsArray = false;

    if (raw !== null) {
      try {
        storedIsArray = Array.isArray(JSON.parse(raw));
      } catch {
        storedIsArray = false;
      }
    }

    if (!storedIsArray) {
      setCategoryKeys(allCategoryKeys);
    }
  }, [allCategoryKeys, setCategoryKeys]);

  /** 只有勾选真的收窄了结果才亮筛选图标：全选不亮，一个没勾（会筛空）亮 */
  const categoriesFiltered = useMemo(
    () => isCheckSelectionNarrowed(allCategoryKeys, categoryKeys),
    [allCategoryKeys, categoryKeys],
  );

  const active = isNotesFilterActive(
    { date, keyword, range },
    categoriesFiltered,
  );

  const apply = useCallback(
    (notes: NoteSummary[]) =>
      filterNotes(notes, { categoryKeys, date, keyword, range }),
    [categoryKeys, date, keyword, range],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setRangeState('all');
    setDate('');
    setCategoryKeys(allCategoryKeys);
  }, [allCategoryKeys, setCategoryKeys, setDate, setKeyword, setRangeState]);

  return {
    active,
    apply,
    categoriesFiltered,
    categoryKeys,
    date,
    keyword,
    range,
    reset,
    setCategoryKeys,
    setDate,
    setKeyword,
    setRange,
  };
};
