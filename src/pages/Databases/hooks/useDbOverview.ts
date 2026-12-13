import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbOverview } from '../utils/api';
import type { DbOverview } from '../types';

/** 实例概览的取数与状态：首次进入、页面刷新共用一条 reload */
export const useDbOverview = () => {
  const [overview, setOverview] = useState<DbOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 重新读一次；失败会抛出去，页面刷新据此提示「刷新失败」 */
  const reload = useCallback(async (): Promise<void> => {
    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchDbOverview();

      if (requestId.current !== current) {
        return;
      }

      setOverview(payload.overview);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setError(getErrorMessage(caught, '读取数据库概览失败'));

      throw caught;
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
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
  }, [reload]);

  return { error, loading, overview, reload };
};
