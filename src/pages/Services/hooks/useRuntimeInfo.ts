/**
 * 运行时信息（页面宿主 + 入口层）：进页面取一次，页面刷新时重取。
 *
 * 与 agent 的状态是两条独立链路：agent 离线不影响宿主与入口层的数据，
 * 反过来宿主中间件在、agent 没起时这几条照样要显示。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchRuntime } from '@/services/api';
import type { RuntimeInfo } from '@/services/types';
import { getErrorMessage } from '@/utils/error';

/** 运行时信息 hook 暴露的状态 */
export type RuntimeInfoState = {
  /** 最近一次读到的运行时信息；从未成功为 null */
  info: RuntimeInfo | null;
  /** 最近一次读取失败的原因；成功一次即清空 */
  error: string | null;
  /** 重新读取；迟到的旧响应会被新请求顶替 */
  refresh: () => Promise<void>;
};

export function useRuntimeInfo(): RuntimeInfoState {
  const [info, setInfo] = useState<RuntimeInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** 请求序号：连点刷新时只认最后一次的结果 */
  const latestRequest = useRef(0);
  /** 正在飞的请求：新请求发出或组件卸载时作废它，迟到响应不再写状态 */
  const inFlight = useRef<AbortController | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    latestRequest.current += 1;
    const request = latestRequest.current;

    inFlight.current?.abort();
    const controller = new AbortController();

    inFlight.current = controller;

    try {
      const next = await fetchRuntime(controller.signal);

      if (request === latestRequest.current) {
        setInfo(next);
        setError(null);
      }
    } catch (err) {
      // 被新请求顶替或组件卸载取消的那一次不算失败
      if (controller.signal.aborted || request !== latestRequest.current) {
        return;
      }

      setError(getErrorMessage(err, '无法读取运行时信息'));
    }
  }, []);

  useEffect(() => {
    /*
     * 首屏这一次放进宏任务：effect 体里直接调取数会在同一轮渲染里写状态，
     * 触发级联渲染（读日志的 `useServiceLog` 也是同一条 setTimeout 起法）。
     * 清理时撤销定时器并作废在飞的请求，卸载后的响应不再写状态。
     */
    const timer = window.setTimeout(() => void refresh(), 0);

    return () => {
      window.clearTimeout(timer);
      inFlight.current?.abort();
    };
  }, [refresh]);

  return { info, error, refresh };
}
