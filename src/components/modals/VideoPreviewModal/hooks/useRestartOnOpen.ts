/**
 * 「从头播」：设置关掉续播后，每次打开预览都把画面拉回片头。
 *
 * 页面窗每次打开都是新元素，本来就从头；要管的是程序坞窗——收进坞里不卸载，
 * `<video>` 连缓冲一起留在原地，接回来时它自己不会回到 0，于是关掉续播仍会接着播。
 * 只在「关 → 开」那一刻归零：设置开关本身不改正在播的这一段，免得改设置也把人拉回开头。
 */

import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';

type UseRestartOnOpenOptions = {
  /** 弹窗是否打开：收起（停泊）时按这个翻假，接回来再翻真 */
  opened: boolean;
  /** 设置里「续播」是否为开：开着就交给续播点，不强制回片头 */
  resumePlayback: boolean;
  /** 续读 / 续播作用范围是否覆盖当前这一窗：不覆盖就按「从头播」处理 */
  resumeInScope: boolean;
  /** 当前可见那一支的播放器元素：由 `FreeVideo` 与弹窗共用同一个 ref */
  videoRef: RefObject<HTMLVideoElement | null>;
};

export const useRestartOnOpen = ({
  opened,
  resumeInScope,
  resumePlayback,
  videoRef,
}: UseRestartOnOpenOptions) => {
  const wasOpenedRef = useRef(false);

  useEffect(() => {
    const wasOpened = wasOpenedRef.current;

    wasOpenedRef.current = opened;

    if (!opened || wasOpened || (resumePlayback && resumeInScope)) {
      return;
    }

    const element = videoRef.current;

    // 还没解出元数据：这一趟本来就从 0 开始，等它有位置可跳时也早已不是「刚打开」
    if (
      element === null ||
      element.readyState === HTMLMediaElement.HAVE_NOTHING
    ) {
      return;
    }

    element.currentTime = 0;
  }, [opened, resumeInScope, resumePlayback, videoRef]);
};
