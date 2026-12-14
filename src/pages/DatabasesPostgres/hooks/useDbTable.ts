import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbTable } from '../utils/api';
import type { DbTable, DbTarget } from '../types';

/**
 * 一张表的列 / 索引 / 体积：切换对象时重读。
 *
 * `enabled` 为假时不取数：表结构只服务结构视图，别的视图不必为它发请求。
 */
export const useDbTable = (target: DbTarget | null, enabled = true) => {
  const [table, setTable] = useState<DbTable | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    if (!target || !enabled) {
      setTable(null);
      setLoading(false);
      setError(null);

      return;
    }

    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchDbTable(target);

      if (requestId.current !== current) {
        return;
      }

      setTable(payload.table);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setTable(null);
      setError(getErrorMessage(caught, '读取表结构失败'));

      throw caught;
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, [target, enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    // 首屏这次放进宏任务：effect 体里直接取数会在同一轮渲染写状态，触发级联渲染
    const timer = window.setTimeout(() => {
      void reload().catch(() => {
        // 失败已经落进 error，这里只兜住宏任务里的未处理拒绝
      });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      requestId.current += 1;
    };
  }, [reload, enabled]);

  return { error, loading, reload, table };
};
