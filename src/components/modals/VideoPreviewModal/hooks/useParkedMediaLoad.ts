/**
 * 收坞保活期间的画面停住与加载续上。
 *
 * 停泊时框体被藏起来，`<video>` 还活着：一翻假就当场停住，不然收进程序坞的视频会继续出声；
 * 停在这一刻的位置由 `timeupdate` 已经记下。藏起来的元素浏览器也可能把「还没解出元数据」
 * 的那一趟加载挂起，回来仍是转圈——这时显式再拉一次，等用户点回来就已经能播。
 * 只对**已经挂过地址**的那一支做：懒加载还没放行的实例一点资源都没取（`NETWORK_EMPTY`），
 * 用户还没要看，停泊里不该替他读盘。
 * 已经就绪 / 正在加载的一律不动：重开一次 `load()` 会把已缓冲的进度整段扔掉。
 */

import type { RefObject } from 'react';
import { useEffect } from 'react';

type UseParkedMediaLoadOptions = {
  /** 弹窗是否打开：收起（停泊）时按这个翻假 */
  opened: boolean;
  /** 播放器元素：由弹窗与 `FreeVideo` 共用同一个 ref */
  videoRef: RefObject<HTMLVideoElement | null>;
};

export const useParkedMediaLoad = ({
  opened,
  videoRef,
}: UseParkedMediaLoadOptions) => {
  useEffect(() => {
    const element = videoRef.current;

    if (opened || element === null) {
      return;
    }

    element.pause();

    /*
     * 还没挂过地址（懒加载没放行过）：这一趟不替用户去读盘——停泊里拉一次就等于
     * 把「打开不读盘」又还回去了。`NETWORK_EMPTY` 就是一点资源都没选。
     */
    if (element.networkState === HTMLMediaElement.NETWORK_EMPTY) {
      return;
    }

    if (
      element.readyState < HTMLMediaElement.HAVE_METADATA &&
      element.networkState !== HTMLMediaElement.NETWORK_LOADING
    ) {
      element.load();
    }
  }, [opened, videoRef]);
};
