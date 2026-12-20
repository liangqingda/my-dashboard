/**
 * 公考列表的筛选条件（关键词 + 分类 + 复习状态）。
 *
 * 类型不在这里：它已经放到标题栏指标上，点击即时切换，同样进地址栏 `kind`
 * （见页面 `index.tsx`）。这里的三项记在 query 上，缺省条件不写参数；
 * 筛选本身是纯函数（见 `utils/notes`），这里只管读写 URL 与「没条件就不筛」。
 */

import { useCallback, useMemo } from 'react';

import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import { useUrlCategoryFilter } from '@/hooks/useUrlCategoryFilter';
import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import { CATEGORY_PARAM, KEYWORD_PARAM } from '@/utils/filter-query';
import { STRING_CODEC } from '@/utils/local-storage';

import { DUE_CODEC, DUE_PARAM } from '../constants';
import type {
  GovJobCategoryMaps,
  GovJobDue,
  GovJobItem,
  UseNotesFilterResult,
} from '../types';
import { filterItems } from '../utils/notes';

export const useNotesFilter = (
  maps: GovJobCategoryMaps,
): UseNotesFilterResult => {
  const [keyword, setKeyword] = useUrlFilterParam(KEYWORD_PARAM, STRING_CODEC);
  const [due, setDue] = useUrlFilterParam<GovJobDue>(DUE_PARAM, DUE_CODEC);

  const categoryKeysAll = useMemo(() => [...maps.labels.keys()], [maps.labels]);
  const { keys: categoryKeys, setKeys: setCategoryKeys } =
    useUrlCategoryFilter(CATEGORY_PARAM, categoryKeysAll);

  /** 只有勾选真的收窄了结果才亮筛选图标：全选不亮，一个没勾（会筛空）亮 */
  const active =
    keyword.trim() !== '' ||
    isCheckSelectionNarrowed(categoryKeysAll, categoryKeys) ||
    due !== 'all';

  const apply = useCallback(
    (items: GovJobItem[]) =>
      filterItems(
        items,
        {
          categoryKeys,
          due,
          keyword,
        },
        maps,
      ),
    [categoryKeys, due, keyword, maps],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setCategoryKeys(categoryKeysAll);
    setDue('all');
  }, [categoryKeysAll, setCategoryKeys, setDue, setKeyword]);

  return {
    active,
    apply,
    categoryKeys,
    due,
    keyword,
    reset,
    setCategoryKeys,
    setDue,
    setKeyword,
  };
};
