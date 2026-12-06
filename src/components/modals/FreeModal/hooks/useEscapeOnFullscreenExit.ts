/**
 * 浏览器整屏里按下的 Esc：浏览器会先把这一下拿去退整屏，页面收不到 keydown，
 * 只能由业务按 `fullscreenchange` 反推上来（`useBrowserFullscreen` 的 `userExitTick`）。
 * 这里让这一下仍按 Esc 同一口径收场：窗内还有一层模式（`onRequestEscape`）就先退那一层，
 * 否则照 `closeOnEscape` 关窗；主动退出整屏（按钮 / `F` / 收起 / 关窗）不进计数，不会误关。
 */

import { useEffect, useRef } from 'react';

type UseEscapeOnFullscreenExitOptions = {
  /** 这一窗开着没有：关着的窗不响应（收坞保活的窗仍挂着一份计数） */
  opened: boolean;
  /** 整屏里用户自己退出的计数；没给就不接这件事（普通弹窗与阅读全屏） */
  tick: number | undefined;
  /** Esc 已经交给业务（`onRequestEscape`）：有它就执行它，不关窗 */
  escapeOverridden: boolean;
  /** `closeOnEscape`：这一下该不该关窗 */
  closeOnEscape: boolean;
  onRequestEscape?: (() => void) | null;
  /** 关窗（与 Esc 同一条：已收录收回程序坞、未收录真关） */
  close: () => void;
};

export const useEscapeOnFullscreenExit = ({
  close,
  closeOnEscape,
  escapeOverridden,
  onRequestEscape,
  opened,
  tick,
}: UseEscapeOnFullscreenExitOptions): void => {
  const handledTick = useRef(tick);

  useEffect(() => {
    if (tick === undefined) {
      return;
    }

    /* 第一帧就带着计数上来：先记下，别当成刚发生的那一下 */
    if (handledTick.current === undefined) {
      handledTick.current = tick;

      return;
    }

    if (tick === handledTick.current) {
      return;
    }

    handledTick.current = tick;

    if (!opened) {
      return;
    }

    if (escapeOverridden) {
      onRequestEscape?.();

      return;
    }

    if (closeOnEscape) {
      close();
    }
  }, [
    close,
    closeOnEscape,
    escapeOverridden,
    onRequestEscape,
    opened,
    tick,
  ]);
};
