/**
 * 行级写入：把「一次接口调用」的 loading 与错误收在一处，弹窗与工具栏共用。
 *
 * 动作由调用方给（插 / 改 / 删各自拼参数），这里只管状态与文案：
 * 成功返回结果让调用方关窗、刷新，失败把原因留在 `error` 里由弹窗显示。
 */

import { useCallback, useState } from 'react';

import { useMounted } from '@/hooks/useMounted';
import { getErrorMessage } from '@/utils/error';

import type { DbMutation } from '../types';

/** 行级写入的状态机 */
export const useDbMutation = () => {
  const mounted = useMounted();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 跑一次写入动作。
   *
   * @param action 真正发请求的闭包
   * @param failureMessage 失败兜底文案
   * @returns 结果；失败返回 null
   */
  const run = useCallback(
    async (
      action: () => Promise<{ mutation: DbMutation }>,
      failureMessage: string,
    ): Promise<DbMutation | null> => {
      setSaving(true);
      setError(null);

      try {
        const payload = await action();

        return payload.mutation;
      } catch (caught) {
        if (mounted.current) {
          setError(getErrorMessage(caught, failureMessage));
        }

        return null;
      } finally {
        if (mounted.current) {
          setSaving(false);
        }
      }
    },
    [mounted],
  );

  /** 清掉上一次的失败：关窗、换行时调用 */
  const clearError = useCallback(() => setError(null), []);

  return { clearError, error, run, saving };
};
