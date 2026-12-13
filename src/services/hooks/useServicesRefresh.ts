/**
 * 服务快照取数：合并进行中的请求、页面重新可见时补刷一次。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchServices } from '@/services/api';
import type { ServiceStatus, ServicesSnapshotState } from '@/services/types';
import { isSameServiceList } from '@/services/utils';
import { getErrorMessage } from '@/utils/error';

/** 读取服务列表；同一时刻只允许一个请求在飞 */
export function useServicesRefresh(): ServicesSnapshotState {
  const [services, setServices] = useState<ServiceStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [agentOnline, setAgentOnline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const pending = useRef<Promise<void> | undefined>(undefined);

  const refresh = useCallback((): Promise<void> => {
    if (pending.current) {
      return pending.current;
    }

    const load = async () => {
      setRefreshing(true);

      try {
        const list = await fetchServices();

        // 状态没变就保留旧数组引用，ServiceRow 才能跳过重渲染
        setServices((current) =>
          isSameServiceList(current, list) ? current : list,
        );
        setAgentOnline(true);
        setError(null);
        setLastUpdated(new Date().toISOString());

      } catch (err) {
        setAgentOnline(false);
        setError(getErrorMessage(err, '无法连接本机服务'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };

    pending.current = load().finally(() => {
      pending.current = undefined;
    });

    return pending.current;
  }, []);

  const refreshAfterSettled = useCallback(async (): Promise<void> => {
    if (pending.current) {
      await pending.current;
    }

    await refresh();
  }, [refresh]);

  // 进入页面读一次；之后只在「窗口重新可见 / 获得焦点」时补刷，空闲不轮询
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void refresh();
      }
    };

    void refresh();
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('focus', refreshIfVisible);

    return () => {
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('focus', refreshIfVisible);
    };
  }, [refresh]);

  return {
    services,
    loading,
    refreshing,
    agentOnline,
    error,
    lastUpdated,
    refresh,
    refreshAfterSettled,
  };
}
