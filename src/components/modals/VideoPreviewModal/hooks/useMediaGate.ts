/**
 * 懒加载闸门：弹窗打开时不读盘，真要画面的时候再放行。
 *
 * 播放器自己收得到的三条入口（点画面、控制栏播放键、拖进度条）在 `FreeVideo` 内部就地放行；
 * 这一支管的是它收不到的两类：
 * - **播放意图先到、地址后到**：空格走的是弹窗这一层的 `togglePlay`，元素还没有地址时先记下「要播」，
 *   等就绪回调进来再真的放起来，用户那一下不落空；
 * - **要画面才谈得上结果**：截图得等这一片解出帧（`waitReady`），等不到返回 `false`，
 *   由截图自己按原口径提示「还没解出画面」；方向键快进没有可挪的时间点，只负责把片子读起来。
 *
 * 程序坞恢复窗（`dockOrigin: 'dock'`）不懒：那扇窗的承诺是「点回来立刻能播」，
 * 它的热标记也靠打开即就绪。判据由调用方按 `lazy` 传进来，闸门只管放行与等待。
 */

import type { RefObject } from 'react';
import { useCallback, useRef, useState } from 'react';

import { MEDIA_READY_TIMEOUT, READY_STATE_WITH_FRAME } from '../constants';
import type { VideoReadySource } from '../types';

type UseMediaGateParams = {
  /** 这一扇窗是不是懒加载：程序坞恢复窗传 `false`，闸门全程放行 */
  lazy: boolean;
  /** 当前可见那一支的播放器元素：只由可见的那一支挂上来 */
  videoRef: RefObject<HTMLVideoElement | null>;
  /** 就绪要往上报的那一层（坞窗拿它点亮「点开即播」的热标记）：闸门先叫醒在等的，再转给它 */
  onReady?: (source: VideoReadySource) => void;
};

export type UseMediaGateResult = {
  /** 交给播放器的 `loadRequest`：翻真即放行，之后不再回头 */
  loadRequest: boolean;
  /**
   * 播放器的就绪回调转进来：叫醒在等画面的人、补上「先按了播放」，再按原口径往上报
   * （`source` 说明是自己那条还是翻到的别片）。
   */
  handleReady: (source: VideoReadySource) => void;
  /**
   * 元素还没有地址时按下播放 / 快进：放行加载并返回 `true`（这一下已经接管，调用方不要再动元素）；
   * `play` 决定会不会在就绪后补一次播放。已经挂过地址的返回 `false`，调用方按原来的路走。
   */
  takeIdle: (element: HTMLVideoElement, play: boolean) => boolean;
  /** 等到能取帧（截图用）：等不到返回 `false` */
  waitReady: () => Promise<boolean>;
};

export const useMediaGate = ({
  lazy,
  onReady,
  videoRef,
}: UseMediaGateParams): UseMediaGateResult => {
  const [loadRequest, setLoadRequest] = useState(false);
  /** 在等画面的人：就绪或超时各收一次，收的时候整批清掉 */
  const waitersRef = useRef<Array<(ready: boolean) => void>>([]);
  /** 还没地址时按下的播放：就绪后补一次 */
  const pendingPlayRef = useRef(false);

  const handleReady = useCallback(
    (source: VideoReadySource) => {
      const waiters = waitersRef.current;

      waitersRef.current = [];

      for (const settle of waiters) {
        settle(true);
      }

      if (pendingPlayRef.current) {
        pendingPlayRef.current = false;

        void videoRef.current?.play().catch(() => undefined);
      }

      onReady?.(source);
    },
    [onReady, videoRef],
  );

  const takeIdle = useCallback(
    (element: HTMLVideoElement, play: boolean) => {
      if (!lazy || element.readyState > HTMLMediaElement.HAVE_NOTHING) {
        return false;
      }

      pendingPlayRef.current = pendingPlayRef.current || play;
      setLoadRequest(true);

      return true;
    },
    [lazy],
  );

  const waitReady = useCallback(() => {
    const element = videoRef.current;

    if (!lazy || element === null) {
      return Promise.resolve(!lazy);
    }

    if (element.readyState >= READY_STATE_WITH_FRAME) {
      return Promise.resolve(true);
    }

    setLoadRequest(true);

    return new Promise<boolean>((resolve) => {
      let timer = 0;

      const settleOnce = (ready: boolean) => {
        window.clearTimeout(timer);
        resolve(ready);
      };

      /* 超时按元素真实状态收场：真没解出画面就让调用方按原口径提示，不假装成功 */
      timer = window.setTimeout(() => {
        waitersRef.current = waitersRef.current.filter(
          (settle) => settle !== settleOnce,
        );
        settleOnce(element.readyState >= READY_STATE_WITH_FRAME);
      }, MEDIA_READY_TIMEOUT);

      waitersRef.current = [...waitersRef.current, settleOnce];
    });
  }, [lazy, videoRef]);

  return { handleReady, loadRequest, takeIdle, waitReady };
};
