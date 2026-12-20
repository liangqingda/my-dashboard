/**
 * 分类多选筛选（四个笔记页 + 文件类型筛选共用）：缺省 = 全选，收窄后写进 query。
 *
 * 清单是接口 / 数据仓库下发的，晚于首次渲染到达，所以 URL 上存着的键先与当前清单
 * 取交集：清单里已经没有的分类不会把列表筛成空；用户再勾回全选时参数自然消失
 * （全选不占地址栏）。一个都不勾是「筛成空列表」的合法条件，由 codec 的 `*` 表达。
 */

import { useCallback, useMemo } from 'react';

import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import { CATEGORY_PARAM_CODEC } from '@/utils/filter-query';

/** 当前勾中的键（全选时就是整份清单）与换一批勾选 */
export type UseUrlCategoryFilterResult<T extends string> = {
  /** 已勾分类键；缺省时按全选返回整份清单 */
  keys: T[];
  /** 换一批已选分类：勾满即从地址栏摘掉参数 */
  setKeys: (keys: readonly T[]) => void;
};

export const useUrlCategoryFilter = <T extends string>(
  param: string,
  allKeys: readonly T[],
): UseUrlCategoryFilterResult<T> => {
  const [storedKeys, setStoredKeys] = useUrlFilterParam<string[] | null>(
    param,
    CATEGORY_PARAM_CODEC,
  );

  const keys = useMemo(() => {
    if (storedKeys === null) {
      return [...allKeys];
    }

    const known = new Set<string>(allKeys);

    return storedKeys.filter((key): key is T => known.has(key));
  }, [allKeys, storedKeys]);

  const setKeys = useCallback(
    (next: readonly T[]) => {
      const covered =
        next.length === allKeys.length &&
        next.every((key) => allKeys.includes(key));

      setStoredKeys(covered ? null : [...next]);
    },
    [allKeys, setStoredKeys],
  );

  return { keys, setKeys };
};
