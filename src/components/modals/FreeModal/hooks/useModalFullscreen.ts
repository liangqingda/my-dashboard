/**
 * 弹窗全屏的状态：把整个框体铺满视口，只放大可读空间。
 *
 * 三种口径：
 * - 页面弹窗默认把全屏当「怎么看」的偏好，记在 localStorage 里：换篇、关掉重开、刷新页面后
 *   都还是上次的样子；
 * - 页面弹窗也可以传 `defaultActive`：全站设置「打开即全屏」决定每次打开的初始尺寸，
 *   不再读写存储（关掉重开按设置重新来，手动改的尺寸只属于这一次）；
 * - **程序坞里的窗不记**（传 `session: true`）：全屏只属于这一扇窗的这一次打开，
 *   收起 / 关窗后重新打开从普通尺寸开始；窗内翻到别的内容时由程序坞把会话带过去。
 *
 * Esc 不归这里管：Esc 永远是「关掉弹窗」，全屏跟着一起关——同一个键在两种模式下意思不同，
 * 用户只会记住那一次「按了没关掉」。
 */

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import { useStoredField } from '@/hooks/useStoredField';
import { FLAG_FIELD_CODEC } from '@/utils/local-storage';

/** 全屏在偏好对象里的字段名：各弹窗的命名空间不同，字段名一致 */
export const FULLSCREEN_FIELD = 'fullscreen';

type UseModalFullscreenOptions = {
  /**
   * 这一层是不是程序坞窗口：为真时全屏不写存储，改读 / 改程序坞这一扇窗的会话态
   * （`windowFullscreen`），窗内换内容会跟着新内容一起铺满。
   */
  session?: boolean;
  /**
   * 打开时的初始全屏（全站设置里的「打开即全屏」）：传了就每次打开都按它来，
   * 不读写存储；不传则继续按存储记住上次的尺寸。
   */
  defaultActive?: boolean;
  /**
   * 弹窗开着没有：配合 `defaultActive` 在每次打开时重新套用设置。
   * 不传按「一直开着」算，只在挂载时用一次初始值。
   */
  opened?: boolean;
};

/**
 * 管理弹窗的全屏开关。
 *
 * @param storageKey 记住这组偏好的 localStorage 命名空间键（每个业务弹窗一个对象，互不影响）
 * @param options `session: true` 用于坞窗；`defaultActive` 用于「打开即全屏」的页面预览
 * @returns `fullscreen` 当前是否全屏，`toggle` 切换
 */
export const useModalFullscreen = (
  storageKey: string,
  options: UseModalFullscreenOptions = {},
): {
  fullscreen: boolean;
  toggle: () => void;
} => {
  const [stored, setStored] = useStoredField(
    storageKey,
    FULLSCREEN_FIELD,
    FLAG_FIELD_CODEC,
  );
  const hasDefault = options.defaultActive !== undefined;
  const [pageActive, setPageActive] = useState(options.defaultActive === true);
  const wasOpened = useRef(options.opened !== false);
  const dock = useDockOptional();
  const session = options.session === true ? dock : null;

  /* 布局效果里重置：打开那一帧就按设置定好尺寸，不先画一次普通窗再跳成全屏 */
  useLayoutEffect(() => {
    if (!hasDefault) {
      return;
    }

    const opened = options.opened !== false;

    if (opened && !wasOpened.current) {
      setPageActive(options.defaultActive === true);
    }

    wasOpened.current = opened;
  }, [hasDefault, options.defaultActive, options.opened]);

  const pageFullscreen = hasDefault ? pageActive : stored;
  const fullscreen = session === null ? pageFullscreen : session.windowFullscreen;

  const toggle = useCallback(() => {
    if (session !== null) {
      session.setWindowFullscreen(!session.windowFullscreen);

      return;
    }

    if (hasDefault) {
      setPageActive((active) => !active);

      return;
    }

    setStored(!stored);
  }, [hasDefault, session, setStored, stored]);

  return { fullscreen, toggle };
};
