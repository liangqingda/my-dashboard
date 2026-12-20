/**
 * 英语列表的筛选条件（关键词 + 时间范围 + 指定日期 + 分类）。
 *
 * 条件全部提现在地址栏 query（`q` / `range` / `date` / `category`）：刷新、复制链接、
 * 新标签页打开都回到同一份筛选，缺省条件不写参数。筛选本身是纯函数
 * （见 `utils/filter-notes`），这里只管读写 URL 与「没条件就不筛」。
 * 与预览弹窗里的正文筛选（`hooks/useNoteFilter`）互不相干：一个筛列表，一个筛正文。
 *
 * 关键词命中 md 相对路径、记录 ID、文件名与目标知识点（大小写不敏感子串，口径见纯函数）。
 * 分类是多选：缺参数即全选，一个都没勾（`*`）会筛成空列表。
 */

import { useCallback, useMemo } from 'react';
import dayjs from 'dayjs';

import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import { useUrlCategoryFilter } from '@/hooks/useUrlCategoryFilter';
import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import {
  CATEGORY_PARAM,
  DATE_PARAM,
  KEYWORD_PARAM,
  RANGE_PARAM,
} from '@/utils/filter-query';
import { STRING_CODEC } from '@/utils/local-storage';

import { NOTES_FILTER_RANGE_CODEC } from '../constants';
import { filterNotes, isNotesFilterActive } from '../utils/filter-notes';
import type {
  NoteSummary,
  NotesTimeRange,
  UseNotesFilterResult,
} from '../types';

export const useNotesFilter = (
  allCategoryKeys: string[],
): UseNotesFilterResult => {
  const [keyword, setKeyword] = useUrlFilterParam(KEYWORD_PARAM, STRING_CODEC);
  const [range, setRangeParam] = useUrlFilterParam<NotesTimeRange>(
    RANGE_PARAM,
    NOTES_FILTER_RANGE_CODEC,
  );
  const [date, setDate] = useUrlFilterParam(DATE_PARAM, STRING_CODEC);

  const categoryKeysAll = useMemo(() => [...allCategoryKeys], [allCategoryKeys]);
  const { keys: categoryKeys, setKeys: setCategoryKeys } =
    useUrlCategoryFilter(CATEGORY_PARAM, categoryKeysAll);

  const setRange = useCallback(
    (next: NotesTimeRange) => {
      setRangeParam(next);

      // 切到「指定日期」时先落到今天：日历一出现就有选中值，不会停在一个空输入上
      if (next === 'date' && date === '') {
        setDate(dayjs().format('YYYY-MM-DD'));
      }
    },
    [date, setDate, setRangeParam],
  );

  /** 只有勾选真的收窄了结果才亮筛选图标：全选不亮，一个没勾（会筛空）亮 */
  const categoriesFiltered = useMemo(
    () => isCheckSelectionNarrowed(categoryKeysAll, categoryKeys),
    [categoryKeysAll, categoryKeys],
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
    setRangeParam('all');
    setDate('');
    setCategoryKeys(categoryKeysAll);
  }, [categoryKeysAll, setCategoryKeys, setDate, setKeyword, setRangeParam]);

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
