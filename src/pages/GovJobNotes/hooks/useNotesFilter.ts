/**
 * 公考列表的筛选条件（关键词 + 分类 + 复习状态）。
 *
 * 类型不在这里：它已经放到标题栏指标上，点击即时切换、不持久化（见页面 `index.tsx`）。
 * 这里的三项记在 localStorage 里，刷新页面重新进入仍沿用上次的选择；
 * 筛选本身是纯函数（见 `utils/notes`），这里只管状态、持久化与「没条件就不筛」。
 */

import { useCallback, useEffect, useMemo, useRef } from 'react';

import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import { useStoredState } from '@/hooks/useStoredState';
import { readStoredString } from '@/utils/local-storage';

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

  /** 第一次拿到分类清单时默认全选；用户清空过（存储里有值）就不再自动补 */
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current || categoryKeysAll.length === 0) {
      return;
    }

    initialized.current = true;

    if (readStoredString(FILTER_CATEGORY_STORAGE_KEY) === null) {
      setCategoryKeys(categoryKeysAll);
    }
  }, [categoryKeysAll, setCategoryKeys]);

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
