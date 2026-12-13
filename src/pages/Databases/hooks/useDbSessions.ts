import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbSessions } from '../utils/api';
import type { DbSession } from '../types';

/** 会话清单：进页面读一次，之后只靠手动刷新（不做后台轮询） */
export const useDbSessions = () => {
  const [sessions, setSessions] = useState<DbSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchDbSessions();

      if (requestId.current !== current) {
        return;
      }

      setSessions(payload.sessions);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setError(getErrorMessage(caught, '读取会话失败'));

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

  return { error, loading, reload, sessions };
};
