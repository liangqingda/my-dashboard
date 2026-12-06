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
 * 程序坞恢复窗与页面窗同一口径（打开只摆封面，播放 / 截图 / 方向键那一下才放行）；
 * 判据由调用方按 `lazy` 传进来，闸门只管放行与等待。保活实例（`persist`）的放行不随收起收回。
 *
 * 放行按**一次打开**算，不按组件实例：弹窗在页面里常驻（关掉只是不再渲染内容），
 * 状态不会随卸载复位——所以关窗那一刻要把放行收回，否则第一次放过行之后，
 * 之后每次新开预览都会带着「已放行」直接挂地址读盘。收坞保活的窗（`persist`）例外：
 * 元素不卸载，收起来那一下把放行收走就等于把已经读过的一段扔掉。
 */

import type { RefObject } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { MEDIA_READY_TIMEOUT, READY_STATE_WITH_FRAME } from '../constants';
import type { VideoReadySource } from '../types';

type UseMediaGateOptions = {
  /** 这一扇窗是不是懒加载：页面窗与程序坞恢复窗都传 `true`；`false` 时闸门全程放行 */
  lazy: boolean;
  /** 弹窗此刻开着没有：转假就是这一次打开结束，放行状态归零，下次打开重新懒 */
  opened: boolean;
  /**
   * 收坞保活（元素不卸载）：关窗那一刻**不收回放行**——同一支 `<video>` 还挂着地址与缓冲，
   * 收回来就等于把读过的那一段一起扔掉。页面窗关掉即卸载，用默认 `false`，每次重新懒。
   */
  persist?: boolean;
  /** 当前可见那一支的播放器元素：只由可见的那一支挂上来 */
  videoRef: RefObject<HTMLVideoElement | null>;
  /** 就绪要往上报的那一层（坞窗拿它点亮「点开即看」的热标记）：闸门先叫醒在等的，再转给它 */
  onReady?: (source: VideoReadySource) => void;
};

export type UseMediaGateResult = {
  /** 交给播放器的 `loadRequest`：翻真即放行；关窗时收回，下一次打开重新懒 */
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
  opened,
  persist = false,
  videoRef,
}: UseMediaGateOptions): UseMediaGateResult => {
  const [loadRequest, setLoadRequest] = useState(false);
  /** 在等画面的人：就绪或超时各收一次，收的时候整批清掉 */
  const waitersRef = useRef<Array<(ready: boolean) => void>>([]);
  /** 还没地址时按下的播放：就绪后补一次 */
  const pendingPlayRef = useRef(false);
  /**
   * 上一轮的打开状态：关窗那一帧在 render 期校正，不走 effect（React「按 prop 调整 state」写法，
   * 与 `useAnchorPlayer` 同一套）。弹窗在页面里常驻、关掉不卸载，放行状态只有靠这一步才回得到「没放行」。
   */
  const [wasOpened, setWasOpened] = useState(opened);

  if (wasOpened !== opened) {
    setWasOpened(opened);

    if (!opened && !persist) {
      setLoadRequest(false);
    }
  }

  /**
   * 关窗时把「先按下的播放」与在等画面的人一并收回：在等的人按「没等到」收场（返回 `false`），
   * 不让它挂着等下一片就绪——那会把这一次打开的截图请求算到下一次打开的画面上。
   */
  useEffect(() => {
    if (opened) {
      return;
    }

    pendingPlayRef.current = false;

    const waiters = waitersRef.current;

    waitersRef.current = [];

    for (const settle of waiters) {
      settle(false);
    }
  }, [opened]);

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
