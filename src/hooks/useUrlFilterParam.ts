/**
 * 单个筛选条件与地址栏 query 的双向同步。
 *
 * 读：每次渲染从 query 现算（`codec.decode`），不另存 state 副本——浏览器前进后退、
 * 手改地址栏都立刻反映到列表。写：只 replace 不压历史栈，敲关键词不会攒出一串历史；
 * 其余参数（下钻层级 `path`、打开的记录 `note`、文件页目录 `dir`）原样保留。
 *
 * 参数名与值的口径归各页的 `constants.ts`（见 `utils/filter-query` 的编解码）。
 */

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import type { QueryParamCodec } from '@/utils/filter-query';
import { withQueryParam } from '@/utils/route-query';

/** 当前值 + 改写动作；写空串即把参数从地址栏摘掉 */
export type UseUrlFilterParamResult<T> = readonly [T, (next: T) => void];

export const useUrlFilterParam = <T>(
  param: string,
  codec: QueryParamCodec<T>,
): UseUrlFilterParamResult<T> => {
  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * 按 query 原值缓存：分类这类条件是数组，每次渲染现解一份会让下游 memo 全部失效
   * （地址栏没变就复用同一份结果）。
   */
  const raw = searchParams.get(param);
  const value = useMemo(() => codec.decode(raw), [codec, raw]);

  const setValue = useCallback(
    (next: T) => {
      setSearchParams((prev) => withQueryParam(prev, param, codec.encode(next)), {
        replace: true,
      });
    },
    [codec, param, setSearchParams],
  );

  return [value, setValue] as const;
};
