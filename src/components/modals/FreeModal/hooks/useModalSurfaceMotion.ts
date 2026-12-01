/**
 * 弹窗根节点的动画标记与开合装配：`FreeModal` 只调这一处，不再自己算 id、拼属性。
 *
 * 两个属性分开挂：
 * - `data-dock-surface` 只给程序坞的开合动画找框体，且只在开着时挂——关掉的弹窗组件库会留下
 *   空壳根节点，空壳带标记会让下一次开窗先量到空壳、整段动画被跳过；
 * - `data-motion-surface` 一直挂着，它自己在查找时挑「还挂着内容框」的那个根节点，且不跟
 *   「当前内容那条」的 id 走（翻篇重播开窗动画就出在这）。
 */

import { useId } from 'react';

import { useDockWindowMotion } from '@/dock/dock-window/motion-context';
import type { DockDescriptor } from '@/dock/types';
import { dockContentKey } from '@/dock/utils/dock-content';

import { useModalMotion } from './useModalMotion';

type UseModalSurfaceMotionParams = {
  /** 程序坞描述：给了就用它算窗的身份（同一扇窗的动画按同一个 id 找框体） */
  dock?: DockDescriptor;
  /** 当前是否全屏：全屏时不做几何位移 */
  fullscreenActive: boolean;
  /** 动画播完之后的真正关闭 */
  onClose: () => void;
  /** 是否打开 */
  opened: boolean;
  /** 没有程序坞描述时，业务直接交代窗的身份（正文加载中也能开合） */
  surfaceId?: string;
};

type UseModalSurfaceMotionResult = {
  /** 是否正在播关闭动画 */
  isClosing: () => boolean;
  /** 关闭入口：先动画、再按 `after`（不传就是 `onClose`）收场 */
  requestClose: (after?: () => void) => void;
  /** 摊到 `Modal` 上的根节点 data 属性 */
  surfaceProps: Record<string, string>;
};

export const useModalSurfaceMotion = ({
  dock,
  fullscreenActive,
  onClose,
  opened,
  surfaceId,
}: UseModalSurfaceMotionParams): UseModalSurfaceMotionResult => {
  const fallbackId = useId();
  /*
   * 开合动画的 id 只认「窗自己」：业务给的 `surfaceId` → 程序坞窗口自己的条目 → 实例 id。
   * 不跟 `dock.id`（当前内容那条）走：翻篇一换内容，id 就换，开窗动画会被重播一遍。
   * `dock.id` 只交给关窗落点用（`contentId`）——同一扇窗里换条，落点要跟着换。
   */
  const motionSurfaceId = surfaceId ?? dock?.surfaceId ?? fallbackId;

  /*
   * 开窗动画归谁看宿主：坞窗冷唤起（从图标长出来）也走这一层——和页面里打开的弹窗
   * 同一套动画，取数慢只是这一趟内部骨架换正文；宿主自己滑窗换窗 / 原地换内容时传 `host`，
   * 这里就完全让位，不叠第二趟。
   */
  const dockMotion = useDockWindowMotion();

  const { isClosing, requestClose } = useModalMotion({
    contentKey: dock === undefined ? undefined : dockContentKey(dock.id),
    enabled: dockMotion === 'self',
    geometryEnabled: !fullscreenActive,
    onClose,
    opened,
    surfaceId: motionSurfaceId,
  });

  /*
   * 宿主按这个属性找框体（收起回图标、坞内滑窗）。加载期 `dock` 还没给，
   * 用业务交代的 `surfaceId` 兜住，属性从第一帧就挂上。
   */
  const dockSurfaceId = dock?.surfaceId ?? dock?.id ?? surfaceId;

  const surfaceProps: Record<string, string> = {
    'data-motion-surface': motionSurfaceId,
  };

  if (dockSurfaceId !== undefined && opened) {
    surfaceProps['data-dock-surface'] = dockSurfaceId;
  }

  return { isClosing, requestClose, surfaceProps };
};
