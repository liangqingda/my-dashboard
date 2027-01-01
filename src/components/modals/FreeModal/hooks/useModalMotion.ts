/**
 * 弹窗开合动画的时序：打开时从「用户点的那一点」长出来，关闭时缩回「窗里现在这一条」那一格。
 * 起点只能是点开那一下（内容还没有），落点不能定格在同一个点——窗里翻过篇，落点得跟着当前内容走
 * （`utils/content-anchor`）。
 *
 * 关闭不立刻卸载：先播一段反向动画，结束才调 `onClose`。这样业务侧「关窗即清数据、
 * 组件直接 `return null`」的写法不用改——动画期间框体与内容都还活着（视频也还是活画面），
 * 动画结束才随 `onClose` 一起卸。代价是 `onClose` 晚一拍生效，页面状态晚一拍清空。
 *
 * 分工：置物架窗（`ShelfWindowMotionContext` 为 `self`）与页面弹窗跑同一趟动画，宿主只在架内
 * 换窗、收起回图标时接管（那时传 `host`，这里整个不播）；全屏时不做几何位移（100vw 从一个小点
 * 长出来太夸张），只淡入淡出。动画本身在 `modal-motion.ts`。
 */

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import type { PointerOrigin } from '@/utils/pointer-origin';
import { readPointerOrigin } from '@/utils/pointer-origin';

import { animateEnter, playExit, watchForContent } from './useModalMotionAnimations';

type UseModalMotionOptions = {
  /** 这一层是否自己播开合：置物架窗口交给 Provider，传 false */
  enabled: boolean;
  /** 是否允许「缩放 + 位移」：全屏时传 false，只做淡入淡出 */
  geometryEnabled: boolean;
  /** 真正关闭：动画播完才调 */
  onClose: () => void;
  /** 是否打开 */
  opened: boolean;
  /** 找框体用的根节点 id（与根节点上的 `data-motion-surface` 同值） */
  surfaceId: string;
  /**
   * 窗里此刻显示的那一条的内容键（`shelfContentKey`）：关窗落点按它现查页面里那一格。
   * 不参与开窗动画的 id——翻篇换内容不该把开窗动画重播一遍。
   */
  contentKey?: string;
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
  contentKey,
  enabled,
  geometryEnabled,
  onClose,
  opened,
  surfaceId,
}: UseModalMotionOptions): UseModalMotionResult => {
  const originRef = useRef<PointerOrigin | null>(null);
  /**
   * 开窗那一下要不要做几何位移（全屏只淡入淡出）。
   * **只作开窗时的判据读，不进 effect 依赖**：切进 / 切出全屏都会把它翻一次，
   * 进了依赖，开窗动画就跟着整段重播——框体缩回 header 上那颗全屏按钮再长回来，就是那一下闪。
   */
  const geometryEnabledRef = useRef(geometryEnabled);
  const contentKeyRef = useRef(contentKey);
  /** 打开那一刻显示的是哪一条：没换过篇，落点就还按「点下去的那一点」 */
  const openedContentKeyRef = useRef(contentKey);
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

  /*
   * 最新内容键：用 **layout effect** 同步，且必须声明在开窗那个 layout effect 之前——
   * 被动 effect 跑在 layout effect 之后，开窗那一刻会读到上一趟（常常是 `undefined`）的值，
   * 一关窗就被判成「换过篇」，落点就跟着跑去查页面那一格而不是点下去的那一点。
   */
  useLayoutEffect(() => {
    contentKeyRef.current = contentKey;
  }, [contentKey]);

  /*
   * 几何位移的判据同样在开窗前同步好：切全屏不重播开窗动画，但下一次真的开窗要按当下的尺寸口径走。
   */
  useLayoutEffect(() => {
    geometryEnabledRef.current = geometryEnabled;
  }, [geometryEnabled]);

  useLayoutEffect(() => {
    if (!opened || !enabled) {
      return undefined;
    }

    // 重新打开：作废上一轮还没跑完的关闭，状态不再算「正在收」
    tokenRef.current += 1;
    closingRef.current = false;

    const origin = geometryEnabledRef.current ? readPointerOrigin() : null;

    originRef.current = origin;
    // 走 ref 读：内容键不能进 effect 依赖，否则翻篇会把开窗动画重播一遍
    openedContentKeyRef.current = contentKeyRef.current;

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
  }, [enabled, opened, surfaceId]);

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

      /*
       * 没换过篇：落点还是点下去的那一点（原来精确到按钮 / 指针）；
       * 换过篇才按「现在这一条」在页面上找那一格。
       */
      const switchedFrom =
        contentKeyRef.current === openedContentKeyRef.current
          ? undefined
          : contentKeyRef.current;

      void playExit(surfaceId, originRef.current, switchedFrom).then(finish, finish);
    },
    [enabled, surfaceId],
  );

  return { isClosing, requestClose };
};
