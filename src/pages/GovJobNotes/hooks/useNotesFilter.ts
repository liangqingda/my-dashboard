/**
 * 公考列表的筛选条件（关键词 + 分类 + 类型 + 复习状态）。
 *
 * 条件记在 localStorage 里：刷新页面重新进入仍沿用上次的选择；
 * 筛选本身是纯函数（见 `utils/notes`），这里只管状态、持久化与「没条件就不筛」。
 */

import { useCallback } from 'react';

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

  const active =
    keyword.trim() !== '' ||
    categoryKeys.length > 0 ||
    kinds.length > 0 ||
    due !== 'all';

  const apply = useCallback(
    (items: GovJobItem[]) =>
      filterItems(
        items,
        { categoryKeys, due, keyword, kinds: storedKinds.filter(isKind) },
        maps,
      ),
    [categoryKeys, due, keyword, maps, storedKinds],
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
    categoryKeys,
    due,
    keyword,
    kinds,
    reset,
    setCategoryKeys,
    setDue,
    setKeyword,
    setKinds,
  };
};
