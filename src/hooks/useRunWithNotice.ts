/**
 * 把一次「点了就该有回音」的异步动作收成一条提示：成功说结果，失败说原因。
 *
 * 外部打开这类动作没有可写回的状态，唯一副作用就是那条 toast；挂载守卫、错误文案兜底
 * 与「别让点击没反应」的收口都在这里一份，调用方只给动作本身与两句文案。
 */

import { useCallback } from 'react';

import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import { useMounted } from './useMounted';

/** 一次动作的两句文案 */
export type RunWithNoticeMessages<T> = {
  /** 成功文案：拿到动作返回值，说清结果（用哪个应用打开、落到哪一层） */
  success: (result: T) => string;
  /** 失败兜底：动作本身没给出可读原因时用它 */
  failure: string;
};

/**
 * 管理「跑一次动作 + 给一条提示」。
 *
 * @returns 执行函数：动作返回后按挂载状态决定要不要提示
 */
export const useRunWithNotice = () => {
  const mounted = useMounted();

  return useCallback(
    <T>(run: () => Promise<T>, messages: RunWithNoticeMessages<T>): void => {
      void run()
        .then((result) => {
          if (!mounted.current) {
            return;
          }

          notify({ message: messages.success(result) });
        })
        .catch((error: unknown) => {
          if (!mounted.current) {
            return;
          }

          notify({
            color: 'red',
            message: getErrorMessage(error, messages.failure),
          });
        });
    },
    [mounted],
  );
};
