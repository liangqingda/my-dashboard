/**
 * 视频预览的网页全屏与置物架尺寸口径：
 * - 页面窗沿用设置里记住的网页全屏；
 * - 置物架恢复窗固定普通尺寸，窗内可临时铺满，收起前复位；
 * - 整屏（浏览器 Fullscreen API）与网页全屏互斥：点哪一颗就换到哪一档，不叠加。
 * 同时给出设置 / 选集弹层的 portal 层级（置物架窗口 1000，弹层要压在它上面）。
 */

import { useCallback, useState } from 'react';

import { SHELF_POPOVER_Z_INDEX } from '@/shelf/constants';
import { useShelfOptional } from '@/shelf/hooks/useShelf';

import type { VideoPreviewSettings } from './useVideoSettings';

type UseVideoViewportOptions = {
  /** 这一窗来自页面还是置物架 */
  shelfOrigin: 'page' | 'shelf';
  /** 退出浏览器整屏 */
  exit: () => Promise<void>;
  /** 当前是否处于浏览器整屏 */
  fullscreen: boolean;
  /** 页面设置（含记住的网页全屏） */
  settings: VideoPreviewSettings;
  /** 改页面设置里的网页全屏 */
  setViewportFullscreen: (active: boolean) => void;
  /** 切浏览器整屏（`useBrowserFullscreen` 的 toggle） */
  toggleFullscreen: () => void;
};

/** 返回网页全屏状态、两档切换动作、收起前动作与弹层层级 */
export const useVideoViewport = ({
  shelfOrigin,
  exit,
  fullscreen,
  settings,
  setViewportFullscreen,
  toggleFullscreen: toggleBrowserFullscreen,
}: UseVideoViewportOptions) => {
  const shelfContext = useShelfOptional();
  const [shelfViewportFullscreen, setShelfViewportFullscreen] = useState(false);
  const viewportFullscreen =
    shelfOrigin === 'shelf' ? shelfViewportFullscreen : settings.viewportFullscreen;
  /**
   * 架窗铺满会话已经从阅读类带过来、浏览器整屏还没落地：这一帧也按铺满排。
   * 不带上就会出现「普通尺寸的视频窗闪一下再撑满」。
   */
  const pendingNativeFullscreen =
    shelfOrigin === 'shelf' &&
    shelfContext?.windowFullscreen === true &&
    !fullscreen;
  const paintedFullscreen =
    fullscreen || viewportFullscreen || pendingNativeFullscreen;

  /** 写这一窗的网页全屏：页面窗进设置（记住偏好），架窗只存在这一扇窗的会话里 */
  const setViewport = useCallback(
    (active: boolean) => {
      if (shelfOrigin === 'shelf') {
        setShelfViewportFullscreen(active);

        return;
      }

      setViewportFullscreen(active);
    },
    [shelfOrigin, setViewportFullscreen],
  );

  /**
   * 切网页全屏：整屏里点这一颗就是「换到另一档」——先把框体铺满再退浏览器整屏，
   * `paintedFullscreen` 全程为真，中间不会缩回普通尺寸；主动退整屏不进 `userExitTick`，窗不会被 Esc 口径关掉。
   * 两档同时开着（打开即全屏 + 记住的网页全屏）时这一下把两档一起退掉，落到普通尺寸。
   */
  const toggleViewportFullscreen = () => {
    setViewport(!viewportFullscreen);

    if (fullscreen) {
      void exit();
    }
  };

  /**
   * 切整屏：进整屏前先退网页全屏，`F` 退出整屏才落到普通尺寸，而不是仍铺满视口（看着像「按了没反应」）。
   * 只在「进入」那一趟退另一档，退出整屏不动网页全屏偏好。
   */
  const toggleFullscreen = () => {
    if (!fullscreen && viewportFullscreen) {
      setViewport(false);
    }

    toggleBrowserFullscreen();
  };

  /** 收起前把浏览器整屏与网页全屏都退掉，置物架窗口恢复出来必须是普通尺寸 */
  const beforeMinimize = async () => {
    if (fullscreen) {
      await exit();
    }

    if (viewportFullscreen) {
      setViewport(false);
    }
  };

  /** 就近弹层压过置物架窗口 / 置物架条，页面窗与置物架窗共用一档 */
  const popoverZIndex = SHELF_POPOVER_Z_INDEX;

  return {
    beforeMinimize,
    paintedFullscreen,
    popoverZIndex,
    toggleFullscreen,
    toggleViewportFullscreen,
    viewportFullscreen,
  };
};
