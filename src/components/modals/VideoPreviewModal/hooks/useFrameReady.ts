/**
 * 两支播放器（锚点那支 / 翻到的别片）各自的帧就绪状态。
 *
 * 截图要取当前帧：帧没解出来前截图按钮置灰。锚点那支在后台解好也算就绪，翻回来不必等；
 * 别片那支记下条目 id，旧片的就绪状态不会套到新片头上。
 */

import { useState } from 'react';

type UseFrameReadyOptions = {
  /** 当前可见的是不是锚点那支 */
  anchorVisible: boolean;
  /** 当前条目 id：别片的就绪状态按它对齐 */
  activeItemId: string | null;
};

export type UseFrameReadyResult = {
  /** 可见那支已经解出可取的帧 */
  captureReady: boolean;
  /** 锚点那支的帧就绪回报 */
  handleOwnFrameReady: (ready: boolean) => void;
  /** 别片那支的帧就绪回报 */
  handleOtherFrameReady: (ready: boolean) => void;
};

/**
 * 汇总两支播放器的帧就绪状态，给可见那支出一个能不能截图的判据。
 */
export const useFrameReady = ({
  anchorVisible,
  activeItemId,
}: UseFrameReadyOptions): UseFrameReadyResult => {
  const [ownReady, setOwnReady] = useState(false);
  const [otherReady, setOtherReady] = useState<{
    id: string | null;
    ready: boolean;
  }>({ id: null, ready: false });

  const other = otherReady.id === activeItemId && otherReady.ready;
  const captureReady = anchorVisible ? ownReady : other;

  return {
    captureReady,
    handleOwnFrameReady: setOwnReady,
    handleOtherFrameReady: (ready) => setOtherReady({ id: activeItemId, ready }),
  };
};
