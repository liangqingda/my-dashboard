/**
 * 表格列排序状态：按哪一列、什么方向，以及点列标题时的切换规则。
 *
 * 切换规则全站只有这一份：同一列上再点一次反转方向，换一列时用这一列的自然默认方向
 * （如「更新时间」新的在前、「学习顺序」从第 1 站往后读）。排序方向只留会话内、不写
 * localStorage——它由当前数据与这次想看的顺序决定，记下来只会让下次进来看到的与数据现状对不上。
 *
 * `defaults` 必须是模块级常量：它进了 `sortBy` 的依赖，每次渲染新建就会把 `memo` 的表格击穿。
 */

import { useCallback, useState } from 'react';

/** 表格列排序方向 */
export type SortDirection = 'asc' | 'desc';

/** 表格当前的排序状态 */
export type SortState<Key extends string> = {
  /** 按哪一列排 */
  key: Key;
  /** 排序方向 */
  direction: SortDirection;
};

/** 排序状态与点击列标题的动作 */
export type UseTableSortResult<Key extends string> = {
  /** 当前排序状态 */
  sort: SortState<Key>;
  /** 点击列标题：切到这一列，或同一列上反转方向 */
  sortBy: (key: Key) => void;
};

export const useTableSort = <Key extends string>(
  initial: SortState<Key>,
  defaults: Record<Key, SortDirection>,
): UseTableSortResult<Key> => {
  const [sort, setSort] = useState(initial);

  const sortBy = useCallback(
    (key: Key) => {
      setSort((current) =>
        current.key === key
          ? {
              key,
              direction: current.direction === 'asc' ? 'desc' : 'asc',
            }
          : { key, direction: defaults[key] },
      );
    },
    [defaults],
  );

  return { sort, sortBy };
};
