/**
 * 技术笔记列表的筛选条件（关键词 + 时间范围 + 指定日期 + 分类）。
 *
 * 条件全部提现在地址栏 query（`q` / `range` / `date` / `category`）：刷新、复制链接、
 * 新标签页打开都回到同一份筛选，缺省条件不写参数。筛选本身是纯函数
 * （见 `utils/filter-records`），这里只管读写 URL 与「没条件就不筛」。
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
import type { TechRecord } from '@/utils/tech-notes';

import { NOTES_FILTER_RANGE_CODEC } from '../constants';
import { filterRecords, isNotesFilterActive } from '../utils/filter-records';
import type { NotesTimeRange, UseNotesFilterResult } from '../types';

export const useNotesFilter = (
  categoryLabels: Map<string, string>,
): UseNotesFilterResult => {
  const [keyword, setKeyword] = useUrlFilterParam(KEYWORD_PARAM, STRING_CODEC);
  const [range, setRangeParam] = useUrlFilterParam<NotesTimeRange>(
    RANGE_PARAM,
    NOTES_FILTER_RANGE_CODEC,
  );
  const [date, setDateParam] = useUrlFilterParam(DATE_PARAM, STRING_CODEC);

  /** 分类清单晚于筛选状态到达：全选口径就是这一份键，URL 缺参数时按它返回 */
  const categoryKeysAll = useMemo(
    () => [...categoryLabels.keys()],
    [categoryLabels],
  );
  const { keys: categoryKeys, setKeys: setCategoryKeys } =
    useUrlCategoryFilter(CATEGORY_PARAM, categoryKeysAll);

  /** 日历回传的是 Date；地址栏统一存 `YYYY-MM-DD` */
  const setDate = useCallback(
    (next: string | Date) =>
      setDateParam(
        typeof next === 'string' ? next : dayjs(next).format('YYYY-MM-DD'),
      ),
    [setDateParam],
  );

  const setRange = useCallback(
    (next: NotesTimeRange) => {
      setRangeParam(next);

      // 切到「指定日期」时先落到今天：日历一出现就有选中值，不会停在一个空输入上
      if (next === 'date' && date === '') {
        setDateParam(dayjs().format('YYYY-MM-DD'));
      }
    },
    [date, setDateParam, setRangeParam],
  );

  /** 只有勾选真的收窄了结果才亮筛选图标：全选不亮，一个没勾（会筛空）亮 */
  const active = isNotesFilterActive(
    { date, keyword, range },
    isCheckSelectionNarrowed(categoryKeysAll, categoryKeys),
  );

  const apply = useCallback(
    (records: TechRecord[]) =>
      filterRecords(
        records,
        { categoryKeys, date, keyword, range },
        categoryLabels,
      ),
    [categoryKeys, categoryLabels, date, keyword, range],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setRangeParam('all');
    setDateParam('');
    setCategoryKeys(categoryKeysAll);
  }, [categoryKeysAll, setCategoryKeys, setDateParam, setKeyword, setRangeParam]);

  return {
    active,
    apply,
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
