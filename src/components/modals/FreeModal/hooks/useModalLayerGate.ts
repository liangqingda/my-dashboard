/**
 * 叠层让位：上面还压着一层「永远在最上面」的浮层（目前只有确认层）时，
 * 底下那扇窗把 Esc / 空格 / 整套快捷键与焦点陷阱一起让出去，只留最上面那层响应。
 *
 * 为什么不靠调用方手传：`closeOnEscape={!confirming}` / `shortcutsEnabled={!confirming}` /
 * `trapFocus={!confirming}` 这套口径原来在每处叠层各写一遍，漏一处就是「一下关两扇」
 * （Esc 把确认层和底下那扇一起关掉）。判据收在这里：最上层（`topLayer`）开着就登记，
 * 其余窗订阅这份计数，自己不是那一层就让位——新增一处叠层只要给外壳标上 `topLayer`，
 * 底下不用再各改一遍。
 */

import { useEffect, useSyncExternalStore } from 'react';

/** 此刻开着的最上层个数：模块级一份，跨弹窗共享（叠层都挂在同一棵 React 树里） */
let topLayerCount = 0;

/** 订阅者：登记 / 撤销时通知每扇开着的窗重算一遍 */
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = (): number => topLayerCount;

const notify = (): void => {
  listeners.forEach((listener) => listener());
};

/** 登记本窗是最上层：开着才登记，关掉 / 卸载即撤销 */
const useTopLayerRegistration = (enabled: boolean): void => {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    topLayerCount += 1;
    notify();

    return () => {
      topLayerCount -= 1;
      notify();
    };
  }, [enabled]);
};

/** 本窗是否要让位给上面那层：自己不是最上层，且此刻有别的窗登记成最上层 */
export const useModalLayerGate = ({
  opened,
  topLayer,
}: {
  opened: boolean;
  topLayer: boolean;
}): boolean => {
  useTopLayerRegistration(opened && topLayer);

  const count = useSyncExternalStore(subscribe, getSnapshot);

  return opened && !topLayer && count > 0;
};
