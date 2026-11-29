/**
 * 弹窗开合动画的时序：打开时从「用户点的那一点」长出来，关闭时缩回同一点。
 *
 * 关闭不立刻卸载：先播一段反向动画，结束才调 `onClose`。这样业务侧「关窗即清数据、
 * 组件直接 `return null`」的写法不用改——动画期间框体与内容都还活着（视频也还是活画面），
 * 动画结束才随 `onClose` 一起卸。代价是 `onClose` 晚一拍生效，页面状态晚一拍清空。
 *
 * 分工：程序坞窗（`DockWindowMotionContext` 为 `self`）与页面弹窗跑同一趟动画，宿主只在坞内
 * 换窗、收起回图标时接管（那时传 `host`，这里整个不播）；全屏时不做几何位移（100vw 从一个小点
 * 长出来太夸张），只淡入淡出。动画本身在 `modal-motion.ts`。
 */

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import type { PointerOrigin } from '@/utils/pointer-origin';
import { readPointerOrigin } from '@/utils/pointer-origin';

import { animateEnter, playExit, watchForContent } from './useModalMotionAnimations';

type UseModalMotionParams = {
  /** 这一层是否自己播开合：程序坞窗口交给 Provider，传 false */
  enabled: boolean;
  /** 是否允许「缩放 + 位移」：全屏时传 false，只做淡入淡出 */
  geometryEnabled: boolean;
  /** 真正关闭：动画播完才调 */
  onClose: () => void;
  /** 是否打开 */
  opened: boolean;
  /** 找框体用的根节点 id（与根节点上的 `data-motion-surface` 同值） */
  surfaceId: string;
};

type UseModalMotionResult = {
  /** 是否正在播关闭动画：期间弹窗仍算打开，重复关闭只认第一次 */
  isClosing: () => boolean;
  /**
   * 关闭入口：先动画、再收场。`after` 是这一轮的收场动作，不传就是 `onClose`
   * （已收录的窗收起后要按「收起」口径收场而不是关页，两边共用同一段动画）。
   */
  requestClose: (after?: () => void) => void;
};

export const useModalMotion = ({
  enabled,
  geometryEnabled,
  onClose,
  opened,
  surfaceId,
}: UseModalMotionParams): UseModalMotionResult => {
  const originRef = useRef<PointerOrigin | null>(null);
  const closingRef = useRef(false);
  const openedRef = useRef(opened);
  const onCloseRef = useRef(onClose);
  /** 每次开合都作废上一轮：重开时迟到的 `onClose` 不能把新窗关掉 */
  const tokenRef = useRef(0);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    openedRef.current = opened;
  }, [opened]);

  useLayoutEffect(() => {
    if (!opened || !enabled) {
      return undefined;
    }

    // 重新打开：作废上一轮还没跑完的关闭，状态不再算「正在收」
    tokenRef.current += 1;
    closingRef.current = false;

    const origin = geometryEnabled ? readPointerOrigin() : null;

    originRef.current = origin;

    const animation = animateEnter(surfaceId, origin);

    if (animation !== null) {
      return () => animation.cancel();
    }

    // 框体还没挂进 DOM（第一帧就打开的窗）：等它出现，别让这段动画被整段跳过
    const pending: { current: Animation | null } = { current: null };
    const stopWatching = watchForContent(
      surfaceId,
      () => animateEnter(surfaceId, origin),
      pending,
    );

    return () => {
      stopWatching();
      pending.current?.cancel();
    };
  }, [enabled, geometryEnabled, opened, surfaceId]);

  const isClosing = useCallback(() => closingRef.current, []);

  const requestClose = useCallback(
    (after?: () => void) => {
      if (!enabled) {
        (after ?? onCloseRef.current)();

        return;
      }

      if (closingRef.current) {
        return;
      }

      closingRef.current = true;
      tokenRef.current += 1;
      const token = tokenRef.current;

      const finish = () => {
        if (token !== tokenRef.current) {
          return;
        }

        closingRef.current = false;

        if (openedRef.current) {
          (after ?? onCloseRef.current)();
        }
      };

      void playExit(surfaceId, originRef.current).then(finish, finish);
    },
    [enabled, surfaceId],
  );

  return { isClosing, requestClose };
};
