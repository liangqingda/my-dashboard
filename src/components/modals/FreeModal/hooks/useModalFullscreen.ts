/**
 * 弹窗全屏的状态：把整个框体铺满视口，只放大可读空间。
 *
 * 全屏是「这一次打开」的临时尺寸，**不进 localStorage**：进 / 退全屏都只是当下的动作，
 * 记下来只会在下次打开时给一个意料之外的尺寸。三种口径：
 * - 页面弹窗传 `defaultActive`（全站「打开即全屏」）：每打开一次按它定初始尺寸，
 *   手动切换只属于这一次；
 * - 不传 `defaultActive` 的弹窗（记录详情等）固定从普通尺寸开始，同样只属于这一次；
 * - **置物架里的窗传 `session: true`**：改读这一扇窗的会话态（`windowFullscreen`），
 *   窗内翻到别的内容时由置物架把会话带过去。
 *
 * 常驻挂载的弹窗（开着关着都在 DOM 里）必须传 `opened`：不然这一次切到的尺寸会留到下一次打开。
 * 不传按「一直开着」算，只在挂载时用一次初始值。
 *
 * Esc 不归这里管：Esc 永远是「关掉弹窗」，全屏跟着一起关——同一个键在两种模式下意思不同，
 * 用户只会记住那一次「按了没关掉」。
 */

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useShelfOptional } from '@/shelf/hooks/useShelf';

type UseModalFullscreenOptions = {
  /**
   * 这一层是不是置物架窗口：为真时全屏改读 / 改置物架这一扇窗的会话态
   * （`windowFullscreen`），窗内换内容会跟着新内容一起铺满。
   */
  session?: boolean;
  /**
   * 每次打开时的初始全屏（全站设置里的「打开即全屏」）：给了就按它来；
   * 不给（或给 `false`）就是固定从普通尺寸开始。
   */
  defaultActive?: boolean;
  /**
   * 弹窗开着没有：配合 `defaultActive` 在每次打开时重新套用这一口径。
   * 不传按「一直开着」算，只在挂载时用一次初始值。
   */
  opened?: boolean;
};

/**
 * 管理弹窗的全屏开关。
 *
 * @param options `session: true` 用于架窗；`defaultActive` 是每次打开时的初始全屏
 * @returns `fullscreen` 当前是否全屏，`toggle` 切换
 */
export const useModalFullscreen = (
  options: UseModalFullscreenOptions = {},
): {
  fullscreen: boolean;
  toggle: () => void;
} => {
  /** 这一次的尺寸：初始按 `defaultActive`，之后只跟着用户手动切换变 */
  const [pageActive, setPageActive] = useState(
    options.session !== true && options.defaultActive === true,
  );
  const wasOpened = useRef(options.opened !== false);
  const shelf = useShelfOptional();
  const session = options.session === true ? shelf : null;

  /* 布局效果里重置：打开那一帧就按口径定好尺寸，不先画一次上次的尺寸再跳回来 */
  useLayoutEffect(() => {
    const opened = options.opened !== false;

    if (opened && !wasOpened.current) {
      setPageActive(options.session !== true && options.defaultActive === true);
    }

    wasOpened.current = opened;
  }, [options.defaultActive, options.opened, options.session]);

  /*
   * 架窗的初始铺满由 Provider 按全站设置写进 `windowFullscreen`，这里只跟着会话走；
   * 没挂在 Provider 下（不该出现）时退回普通尺寸。
   */
  const fullscreen = session === null ? pageActive : session.windowFullscreen;

  const toggle = useCallback(() => {
    if (session !== null) {
      session.setWindowFullscreen(!session.windowFullscreen);

      return;
    }

    setPageActive((active) => !active);
  }, [session]);

  return { fullscreen, toggle };
};
