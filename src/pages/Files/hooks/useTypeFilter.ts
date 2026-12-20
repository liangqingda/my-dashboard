/**
 * 文件类型筛选：勾选哪些分类就显示哪些，默认全选；「全部」勾选框随其余项呈选中 / 半选 / 未选。
 *
 * 勾中的分类进地址栏 query `type`（全选时不写参数），刷新、复制链接、新标签页打开
 * 都回到同一份筛选；默认全选与「一个都不勾（筛成空列表）」分开表达，口径见
 * `utils/filter-query` 的 `CATEGORY_PARAM_CODEC`。
 */

import { useCallback } from 'react';

import { useUrlCategoryFilter } from '@/hooks/useUrlCategoryFilter';

import { FILE_CATEGORY_VALUES, TYPE_PARAM } from '../constants';
import type { FileCategory } from '../types';

export const useTypeFilter = () => {
  const { keys, setKeys } = useUrlCategoryFilter<FileCategory>(
    TYPE_PARAM,
    FILE_CATEGORY_VALUES,
  );

  const onChange = useCallback(
    (next: FileCategory[]) => setKeys(next),
    [setKeys],
  );

  return {
    /** 当前勾选的分类 */
    selected: keys,
    /** 换一批勾选的分类 */
    onChange,
  };
};
