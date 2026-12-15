import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbRows } from '../utils/api';
import type { DbRowFilter, DbRowsPage, DbSortDirection, DbTarget } from '../types';

/** 一页数据的取数参数 */
export type DbRowsQuery = {
  /** 页码（从 0 开始） */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 排序列；空串表示不显式排序（服务端按主键 / ctid） */
  sortColumn: string;
  /** 排序方向 */
  sortDirection: DbSortDirection;
  /** 当前生效的筛选 */
  filter: DbRowFilter | null;
};

/** 一页表数据：翻页、排序、筛选变化都重读一次 */
export const useDbRows = (target: DbTarget | null, query: DbRowsQuery) => {
  const [data, setData] = useState<DbRowsPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const { filter, page, pageSize, sortColumn, sortDirection } = query;

  const load = useCallback(async (refresh: boolean): Promise<void> => {
    if (!target) {
      setData(null);
      setLoading(false);
      setError(null);

      return;
    }

    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchDbRows(target, {
        filter: filter ?? undefined,
        page,
        pageSize,
        refresh,
        sort: sortColumn
          ? { column: sortColumn, direction: sortDirection }
          : undefined,
      });

      if (requestId.current !== current) {
        return;
      }

      setData(payload.page);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setData(null);
      setError(getErrorMessage(caught, '读取表数据失败'));

      throw caught;
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, [filter, page, pageSize, sortColumn, sortDirection, target]);

  useEffect(() => {
    // 首屏这次放进宏任务：effect 体里直接取数会在同一轮渲染写状态，触发级联渲染
    const timer = window.setTimeout(() => {
      void load(false).catch(() => {
        // 失败已经落进 error，这里只兜住宏任务里的未处理拒绝
      });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      requestId.current += 1;
    };
  }, [load]);

  const reload = useCallback(() => load(true), [load]);

  return { data, error, loading, reload };
};
