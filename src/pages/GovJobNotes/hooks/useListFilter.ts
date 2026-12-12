/**
 * 列表的关键词与分类筛选：两项都记 localStorage，回来还按上次的条件。
 *
 * 类型与「到期」两个开关是会话内的即时切换，不归这里（见页面 `index.tsx`）；
 * 这里只管要用户输入的这两项。
 */

import { useStoredState } from '@/hooks/useStoredState';

import {
  FILTER_CATEGORY_STORAGE_KEY,
  FILTER_KEYWORD_STORAGE_KEY,
  STRING_LIST_CODEC,
  TEXT_CODEC,
} from '../constants';
import type { UseListFilterResult } from '../types';

export const useListFilter = (): UseListFilterResult => {
  const [keyword, setKeyword] = useStoredState<string>(
    FILTER_KEYWORD_STORAGE_KEY,
    TEXT_CODEC,
  );
  const [categoryKeys, setCategoryKeys] = useStoredState<string[]>(
    FILTER_CATEGORY_STORAGE_KEY,
    STRING_LIST_CODEC,
  );

  const reset = () => {
    setKeyword('');
    setCategoryKeys([]);
  };

  return { categoryKeys, keyword, reset, setCategoryKeys, setKeyword };
};
