/**
 * 公考列表的筛选条件（关键词 + 分类 + 类型 + 复习状态）。
 *
 * 条件记在 localStorage 里：刷新页面重新进入仍沿用上次的选择；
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
  FILTER_KIND_STORAGE_KEY,
  STRING_LIST_CODEC,
  TEXT_CODEC,
} from '../constants';
import type {
  GovJobCategoryMaps,
  GovJobDue,
  GovJobItem,
  GovJobKind,
  UseNotesFilterResult,
} from '../types';
import { filterItems } from '../utils/notes';

/** 存储里只认这三种类型：写坏的取值直接丢掉，不让它把结果筛成空 */
const isKind = (value: string): value is GovJobKind =>
  value === 'note' || value === 'error' || value === 'practice';

/** 类型全集：勾满等于不按类型筛，判「条件是否生效」时要用它归并 */
const ALL_KINDS: GovJobKind[] = ['note', 'error', 'practice'];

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
  const [storedKinds, setStoredKinds] = useStoredState<string[]>(
    FILTER_KIND_STORAGE_KEY,
    STRING_LIST_CODEC,
  );
  const [due, setDue] = useStoredState<GovJobDue>(
    FILTER_DUE_STORAGE_KEY,
    DUE_CODEC,
  );

  const kinds = storedKinds.filter(isKind);
  const categoryKeysAll = useMemo(() => [...maps.labels.keys()], [maps.labels]);

  /**
   * 勾满与「一个没勾」筛选结果一样，统一归并成空：面板只画「『全部』勾着、子项不勾」，
   * header 的筛选图标也不会因为旧存储里的全量键一直亮着。
   */
  const effectiveKinds = useMemo(
    () => collapseAllSelected(ALL_KINDS, kinds),
    [kinds],
  );
  const effectiveCategoryKeys = useMemo(
    () => collapseAllSelected(categoryKeysAll, categoryKeys),
    [categoryKeys, categoryKeysAll],
  );

  const active =
    keyword.trim() !== '' ||
    effectiveCategoryKeys.length > 0 ||
    effectiveKinds.length > 0 ||
    due !== 'all';

  const apply = useCallback(
    (items: GovJobItem[]) =>
      filterItems(
        items,
        {
          categoryKeys: effectiveCategoryKeys,
          due,
          keyword,
          kinds: effectiveKinds,
        },
        maps,
      ),
    [due, effectiveCategoryKeys, effectiveKinds, keyword, maps],
  );

  const setKinds = useCallback(
    (next: GovJobKind[]) => setStoredKinds(next),
    [setStoredKinds],
  );

  const reset = useCallback(() => {
    setKeyword('');
    setCategoryKeys([]);
    setStoredKinds([]);
    setDue('all');
  }, [setCategoryKeys, setDue, setKeyword, setStoredKinds]);

  return {
    active,
    apply,
    categoryKeys: effectiveCategoryKeys,
    due,
    keyword,
    kinds: effectiveKinds,
    reset,
    setCategoryKeys,
    setDue,
    setKeyword,
    setKinds,
  };
};
