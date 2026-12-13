/**
 * 实例健康与执行日志：进「运维」页签或手动刷新时读一次，不做后台轮询。
 *
 * 两者都跟着当前库走：换库后旧库的表统计与日志没有意义，`key` 由调用方给。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbHealth, fetchDbLog } from '../utils/api';
import type { DbHealth, DbLogEntry } from '../types';

/** 健康快照 + 执行日志的取数 */
export const useDbMaintenance = (database: string | null, logLimit: number) => {
  const [health, setHealth] = useState<DbHealth | null>(null);
  const [entries, setEntries] = useState<DbLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 两份一起刷新：运维页签里它们总是一起看 */
  const reload = useCallback(async (): Promise<void> => {
    if (!database) {
      setHealth(null);
      setEntries([]);
      setLoading(false);
      setError(null);

      return;
    }

    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const [healthPayload, logPayload] = await Promise.all([
        fetchDbHealth(database),
        fetchDbLog(logLimit),
      ]);

      if (requestId.current !== current) {
        return;
      }

      setHealth(healthPayload.health);
      setEntries(logPayload.entries);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setError(getErrorMessage(caught, '读取实例健康失败'));

      throw caught;
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, [database, logLimit]);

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

  return { entries, error, health, loading, reload };
};
