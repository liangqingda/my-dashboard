/**
 * 叠层让位：上面还压着一层「永远在最上面」的浮层（确认层、Markdown 双链引用层）时，
 * 底下那扇窗把 Esc / 空格 / 整套快捷键与焦点陷阱一起让出去，只留最上面那层响应。
 *
 * 为什么不靠调用方手传：`closeOnEscape={!confirming}` / `shortcutsEnabled={!confirming}` /
 * `trapFocus={!confirming}` 这套口径原来在每处叠层各写一遍，漏一处就是「一下关两扇」
 * （Esc 把确认层和底下那扇一起关掉）。判据收在这里：开着的 topLayer 按挂载顺序登记，
 * 只有栈顶那扇活动，其余登记窗与非登记窗一起让位——新增一处叠层只要给外壳标上 `topLayer`，
 * 底下不用再各改一遍。
 */

import { useEffect, useMemo, useSyncExternalStore } from 'react';

/** 一扇登记的最上层弹窗：模块级一份，跨弹窗共享（叠层都挂在同一棵 React 树里） */
type Registration = {
  /** 本窗的身份对象：挂载期间引用稳定，用来在登记列表里认回自己 */
  self: object;
  active: boolean;
};

let registrations: Registration[] = [];

/** 订阅者：登记 / 撤销时通知每扇开着的窗重算一遍 */
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const notify = (): void => {
  listeners.forEach((listener) => listener());
};

/** 此刻栈顶那扇登记窗的身份；没有登记窗时为 null */
const topmostSelf = (): object | null => {
  const last = registrations.findLast((entry) => entry.active);

  return last === undefined ? null : last.self;
};

/** 本窗是否要让位给上面那层：自己不是栈顶，且此刻有别的窗登记成最上层 */
export const useModalLayerGate = ({
  opened,
  topLayer,
}: {
  opened: boolean;
  topLayer: boolean;
}): boolean => {
  /** 本窗的身份对象：挂载期间引用稳定，用来在登记列表里认回自己 */
  const self = useMemo<object>(() => ({}), []);

  useEffect(() => {
    if (!opened || !topLayer) {
      return undefined;
    }

    registrations = [...registrations, { self, active: true }];
    notify();

    return () => {
      registrations = registrations.filter((entry) => entry.self !== self);
      notify();
    };
  }, [opened, topLayer, self]);

  const topSelf = useSyncExternalStore(subscribe, topmostSelf);
  const count = useSyncExternalStore(subscribe, () => registrations.length);

  if (!opened) {
    return false;
  }

  if (!topLayer) {
    return count > 0;
  }

  return topSelf !== self;
};
