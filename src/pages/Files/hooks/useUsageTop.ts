import { useCallback, useRef, useState } from 'react';

import { useMounted } from '@/hooks/useMounted';
import { getErrorMessage } from '@/utils/error';

import type { UsageTopItem, UsageTopKind } from '../types';
import { fetchUsageTop } from '../utils/files-api';

/**
 * 标题栏「存储 / 内存」标签的占用排行弹窗编排：点标签现取一次前 10，
 * 不在进页面时预取、也不后台轮询；关掉弹窗清空榜单，下次打开重新请求。
 * 取数期间换档位 / 关弹窗会 abort 上一次请求，旧响应不会盖到新状态上。
 */
export const useUsageTop = () => {
  /** 当前打开的档位；null 表示弹窗关闭 */
  const [kind, setKind] = useState<UsageTopKind | null>(null);
  /** 榜单条目；还没取到时为空数组 */
  const [items, setItems] = useState<UsageTopItem[]>([]);
  /** 取数进行中：弹窗正文盖加载遮罩 */
  const [loading, setLoading] = useState(false);
  /** 取数失败原因；有值时正文展示错误条 */
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const mounted = useMounted();

  /** 关弹窗：中止在途请求并清空全部临时状态 */
  const close = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setKind(null);
    setItems([]);
    setError(null);
    setLoading(false);
  }, []);

  /** 点标签：记下档位并现取排行；在途请求被新一次打开 / 关弹窗中止后旧响应不落状态 */
  const open = useCallback(
    (next: UsageTopKind) => {
      abortRef.current?.abort();

      const controller = new AbortController();

      abortRef.current = controller;
      setKind(next);
      setItems([]);
      setError(null);
      setLoading(true);

      fetchUsageTop(next, controller.signal)
        .then((nextItems) => {
          if (!controller.signal.aborted) {
            setItems(nextItems);
          }
        })
        .catch((caught: unknown) => {
          if (!controller.signal.aborted) {
            setError(getErrorMessage(caught, '读取占用排行失败'));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted && mounted.current) {
            setLoading(false);
          }
        });
    },
    [mounted],
  );

  return { close, error, items, kind, loading, open };
};
