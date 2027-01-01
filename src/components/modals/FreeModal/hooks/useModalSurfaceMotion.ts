/**
 * 弹窗根节点的动画标记与开合装配：`FreeModal` 只调这一处，不再自己算 id、拼属性。
 *
 * 两个属性分开挂：
 * - `data-shelf-surface` 只给置物架的开合动画找框体，且只在开着时挂——关掉的弹窗组件库会留下
 *   空壳根节点，空壳带标记会让下一次开窗先量到空壳、整段动画被跳过；
 * - `data-motion-surface` 一直挂着，它自己在查找时挑「还挂着内容框」的那个根节点，且不跟
 *   「当前内容那条」的 id 走（翻篇重播开窗动画就出在这）。
 */

import { useCallback, useEffect, useId, useRef } from 'react';

import { useShelfWindowHosted } from '@/shelf/shelf-window/host-context';
import { useShelfWindowMotion } from '@/shelf/shelf-window/motion-context';
import type { ShelfDescriptor } from '@/shelf/types';
import { shelfContentKey } from '@/shelf/utils/shelf-content';

import { useModalMotion } from './useModalMotion';

type UseModalSurfaceMotionOptions = {
  /** 置物架描述：给了就用它算窗的身份（同一扇窗的动画按同一个 id 找框体） */
  shelf?: ShelfDescriptor;
  /** 当前是否全屏：全屏时不做几何位移 */
  fullscreenActive: boolean;
  /** 只做淡入淡出、不做缩放 / 位移：叠在父弹窗之上的引用层传，原地切换 */
  fadeOnly?: boolean;
  /** 动画播完之后的真正关闭 */
  onClose: () => void;
  /** 是否打开 */
  opened: boolean;
  /** 没有置物架描述时，业务直接交代窗的身份（正文加载中也能开合） */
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
  shelf,
  fullscreenActive,
  fadeOnly = false,
  onClose,
  opened,
  surfaceId,
}: UseModalSurfaceMotionOptions): UseModalSurfaceMotionResult => {
  const fallbackId = useId();
  /*
   * 开合动画的 id 只认「窗自己」：业务给的 `surfaceId` → 置物架窗口自己的条目 → 实例 id。
   * 不跟 `shelf.id`（当前内容那条）走：翻篇一换内容，id 就换，开窗动画会被重播一遍。
   * `shelf.id` 只交给关窗落点用（`contentId`）——同一扇窗里换条，落点要跟着换。
   */
  const motionSurfaceId = surfaceId ?? shelf?.surfaceId ?? fallbackId;

  /*
   * 开窗动画归谁看宿主：架窗冷唤起（从图标长出来）也走这一层——和页面里打开的弹窗
   * 同一套动画，取数慢只是这一趟内部骨架换正文；宿主自己滑窗换窗 / 原地换内容时传 `host`，
   * 这里就完全让位，不叠第二趟。
   *
   * `host` 接管只针对顶层架窗自己的框体；挂在宿主子树里的二层弹窗宿主从不摆它的几何，
   * 必须始终自播，否则换窗 / 接管那一趟上下文是 `host`，
   * 二层弹窗关闭会整段跳过缩回动画。判顶层只认 `origin: 'shelf'`。
   */
  const shelfMotion = useShelfWindowMotion();
  const hostedInShelfWindow = useShelfWindowHosted();
  const selfMotion =
    shelfMotion === 'self' || (hostedInShelfWindow && shelf?.origin !== 'shelf');

  const { isClosing, requestClose: playClose } = useModalMotion({
    contentKey: shelf === undefined ? undefined : shelfContentKey(shelf.id),
    enabled: selfMotion,
    geometryEnabled: !fullscreenActive && !fadeOnly,
    onClose,
    opened,
    surfaceId: motionSurfaceId,
  });

  const onCloseRef = useRef(onClose);
  const shelfOrigin = shelf?.origin;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  /**
   * 架窗（`origin: 'shelf'`）的关闭动画归宿主：收起回图标、淡出关窗都由它按框体播，
   * 这里再跑一遍 `playExit` 就是两段收场（先缩回点击点，再被宿主缩一次）。
   * 只有页面弹窗才在这一层播关闭；架窗只保留开窗（从图标长出来）那一趟。
   */
  const requestClose = useCallback(
    (after?: () => void) => {
      if (shelfOrigin === 'shelf') {
        (after ?? onCloseRef.current)();

        return;
      }

      playClose(after);
    },
    [shelfOrigin, playClose],
  );

  /*
   * 宿主按这个属性找框体（收起回图标、架内滑窗）。加载期 `shelf` 还没给，
   * 用业务交代的 `surfaceId` 兜住，属性从第一帧就挂上。
   */
  const shelfSurfaceId = shelf?.surfaceId ?? shelf?.id ?? surfaceId;

  const surfaceProps: Record<string, string> = {
    'data-motion-surface': motionSurfaceId,
  };

  if (shelfSurfaceId !== undefined && opened) {
    surfaceProps['data-shelf-surface'] = shelfSurfaceId;

    /*
     * 置物架窗口自己的框体再挂一道：同一内容可能页面弹窗与架窗各开一扇（id 相同），
     * 宿主只能量到自己这一扇。二层弹窗也带 `surfaceId`，但不带 `origin: 'shelf'`，不算架窗框体。
     */
    if (shelf?.origin === 'shelf') {
      surfaceProps['data-shelf-window'] = '';
    }
  }

  return { isClosing, requestClose, surfaceProps };
};
