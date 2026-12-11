/**
 * 这一窗「关掉」时到底做什么、动画落点在哪。
 *
 * - 引用层（`reference`，坞窗里临时看另一篇）：关闭只收掉这一层、回到下面那篇，
 *   既不收回程序坞、也不刷新条目——它不参与收录，走坞窗那一支会把被引用那篇收成新条目；
 * - 坞窗（`origin: 'dock'`）：关闭就是收回它自己的图标，由程序坞那套动画负责；
 * - 页面弹窗：没换过篇就是**打开点**；换过篇才按「现在这一条」那一格现查（`@/utils/content-anchor`），
 *   查不到仍退回打开点。坞里已有同一条时只刷新条目（`sourceEl` 传 null，
 *   不飞到图标——飞向图标属于 header 那颗「收起到程序坞」按钮），`onMinimize` 给了就按收起
 *   口径收场（页面状态留着），否则照常关页；
 * - 行尾 X 固定走这一套：先把条目刷新再关窗（坞里那条留着），移除改由横线按钮负责。
 */

import { useCallback } from 'react';

import type { DockDescriptor } from '@/dock/types';

type UseModalClosePlanOptions = {
  dock?: DockDescriptor;
  /** 坞里是否已有当前这条（页面弹窗按内容 id、坞窗按它挂着的图标） */
  docked: boolean;
  /** 收回程序坞图标（带飞入动画） */
  minimize: () => void;
  /** 收起口径的收场动作：给了就留页面状态，不给按关页收场 */
  onMinimize?: () => void;
  /** 只刷新坞里那条、不飞到图标 */
  refreshEntry: () => void;
  /** 收回打开点的动画；`after` 是这一轮收场动作 */
  requestClose: (after?: () => void) => void;
};

export const useModalClosePlan = ({
  dock,
  docked,
  minimize,
  onMinimize,
  refreshEntry,
  requestClose,
}: UseModalClosePlanOptions): (() => void) => {
  const dockOrigin = dock?.origin;
  const reference = dock?.reference === true;

  return useCallback(() => {
    if (reference) {
      requestClose();

      return;
    }

    if (dockOrigin === 'dock' && docked) {
      minimize();

      return;
    }

    if (!docked) {
      requestClose();

      return;
    }

    refreshEntry();
    requestClose(onMinimize);
  }, [
    dockOrigin,
    docked,
    minimize,
    onMinimize,
    reference,
    refreshEntry,
    requestClose,
  ]);
};
