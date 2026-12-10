/**
 * 弹窗内容区的「回到顶部」：作用域是这一扇窗的根节点（`Modal` 的根 div，portal 之后仍在它里面），
 * 只认框内的滚动——页面、别的弹窗、程序坞窗口都不算。判定与收回动作都在 `useBackToTop`。
 *
 * 调用方只在弹窗开着时挂这一层：关掉即卸载，重开从「没滚过」重新算，不继承上一次的位置。
 */

import type { RefObject } from 'react';

import { useBackToTop } from '@/hooks/useBackToTop';

type UseModalBackToTopOptions<T extends HTMLElement> = {
  /** 这一扇窗的根节点（`Modal` 的 ref） */
  rootRef: RefObject<T | null>;
};

export const useModalBackToTop = <T extends HTMLElement>({
  rootRef,
}: UseModalBackToTopOptions<T>) =>
  useBackToTop({
    getRoot: () => rootRef.current,
  });
