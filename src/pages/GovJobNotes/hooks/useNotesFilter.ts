/**
 * 公考列表的筛选条件（关键词 + 分类 + 复习状态）。
 *
 * 类型不在这里：它已经放到标题栏指标上，点击即时切换、不持久化（见页面 `index.tsx`）。
 * 这里的三项记在 localStorage 里，刷新页面重新进入仍沿用上次的选择；
 * 筛选本身是纯函数（见 `utils/notes`），这里只管状态、持久化与「没条件就不筛」。
 */

import { useCallback, useMemo } from 'react';

import { collapseAllSelected } from '@/components/fields/FreeCheckList/utils';
import { useStoredState } from '@/hooks/useStoredState';

import {
  DUE_CODEC,
  FILTER_CATEGORY_STORAGE_KEY,
  FILTER_DUE_STORAGE_KEY,
  FILTER_KEYWORD_STORAGE_KEY,
  STRING_LIST_CODEC,
  TEXT_CODEC,
} from '../constants';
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
  const [keyword, setKeyword] = useStoredState<string>(
    FILTER_KEYWORD_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [categoryKeys, setCategoryKeys] = useStoredState<string[]>(
    FILTER_CATEGORY_STORAGE_KEY,
    STRING_LIST_CODEC,
  );
  const [due, setDue] = useStoredState<GovJobDue>(
    FILTER_DUE_STORAGE_KEY,
    DUE_CODEC,
  );

  const categoryKeysAll = useMemo(() => [...maps.labels.keys()], [maps.labels]);

  /**
   * 勾满与「一个没勾」筛选结果一样，统一归并成空：面板只画「『全部』勾着、子项不勾」，
   * header 的筛选图标也不会因为旧存储里的全量键一直亮着。
   */
  const effectiveCategoryKeys = useMemo(
    () => collapseAllSelected(categoryKeysAll, categoryKeys),
    [categoryKeys, categoryKeysAll],
  );

  const active =
    keyword.trim() !== '' || effectiveCategoryKeys.length > 0 || due !== 'all';

  const apply = useCallback(
    (items: GovJobItem[]) =>
      filterItems(
        items,
        {
          categoryKeys: effectiveCategoryKeys,
          due,
          keyword,
        },
        maps,
      ),
    [due, effectiveCategoryKeys, keyword, maps],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setCategoryKeys([]);
    setDue('all');
  }, [setCategoryKeys, setDue, setKeyword]);

  return {
    active,
    apply,
    categoryKeys: effectiveCategoryKeys,
    due,
    keyword,
    reset,
    setCategoryKeys,
    setDue,
    setKeyword,
  };
};
