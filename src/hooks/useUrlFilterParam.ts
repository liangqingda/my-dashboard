/**
 * 单个筛选条件与地址栏 query 的双向同步。
 *
 * 读：每次渲染从 query 现算（`codec.decode`），不另存 state 副本——浏览器前进后退、
 * 手改地址栏都立刻反映到列表。写：只 replace 不压历史栈，敲关键词不会攒出一串历史；
 * 其余参数（下钻层级 `path`、文件页目录 `dir`）按 URL 上原来的写法原样保留。
 *
 * 交给 `codec` 的是 URL 上的**原值**（未解码）：键链要靠分隔符切段，必须自己解一次码，
 * 见 `utils/filter-query`；写地址栏同样走 `buildQueryUrl` 手工拼装，避免整份 query 被重编一遍。
 */

import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';

import type { QueryParamCodec } from '@/utils/filter-query';
import { buildQueryUrl, readRawQueryParam } from '@/utils/route-query';

/** 当前值 + 改写动作；写空串即把参数从地址栏摘掉 */
export type UseUrlFilterParamResult<T> = readonly [T, (next: T) => void];

export const useUrlFilterParam = <T>(
  param: string,
  codec: QueryParamCodec<T>,
): UseUrlFilterParamResult<T> => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  /**
   * 按 query 原值缓存：分类这类条件是数组，每次渲染现解一份会让下游 memo 全部失效
   * （地址栏没变就复用同一份结果）。
   */
  const raw = useMemo(() => readRawQueryParam(search, param), [search, param]);
  const value = useMemo(() => codec.decode(raw), [codec, raw]);

  const setValue = useCallback(
    (next: T) => {
      const href = buildQueryUrl(pathname, search, param, codec.encode(next));

      if (href !== `${pathname}${search}`) {
        navigate(href, { replace: true });
      }
    },
    [codec, navigate, param, pathname, search],
  );

  return [value, setValue] as const;
};
