/**
 * 弹窗全屏的状态：把整个框体铺满视口，只放大可读空间。
 *
 * 页面上的弹窗把全屏当「怎么看」的偏好，记在 localStorage 里：换篇、关掉重开、刷新页面后
 * 都还是上次的样子。**程序坞里的窗不记**（传 `session: true`）：全屏只属于这一扇窗的这一次
 * 打开，收起 / 关窗后重新打开从普通尺寸开始；窗内翻到别的内容时由程序坞把会话带过去。
 *
 * Esc 不归这里管：Esc 永远是「关掉弹窗」，全屏跟着一起关——同一个键在两种模式下意思不同，
 * 用户只会记住那一次「按了没关掉」。
 */

import { useCallback } from 'react';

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
};

/**
 * 管理弹窗的全屏开关。
 *
 * @param storageKey 记住这组偏好的 localStorage 命名空间键（每个业务弹窗一个对象，互不影响）
 * @param options `session: true` 用于坞窗：全屏不进存储，只活在这一扇窗里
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
  const dock = useDockOptional();
  const session = options.session === true ? dock : null;

  const fullscreen = session === null ? stored : session.windowFullscreen;

  const toggle = useCallback(() => {
    if (session !== null) {
      session.setWindowFullscreen(!session.windowFullscreen);

      return;
    }

    setStored(!stored);
  }, [session, setStored, stored]);

  return { fullscreen, toggle };
};
