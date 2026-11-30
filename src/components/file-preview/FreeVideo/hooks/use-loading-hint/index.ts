/**
 * 加载提示的防抖：真的等超过 `delay` 毫秒还没就绪，才认为需要告诉用户「正在读取」。
 *
 * 本地视频再次打开通常几十到一百多毫秒就拿到元数据，没有这道门槛每回都会闪一下转圈；
 * 慢盘 / 云端占位文件这类真的慢的场景才让提示出现。
 * 这一支元素每次挂载只经历一次 loading → ready / error，`visible` 不必跨会话复位。
 *
 * `hold` 是「先压住」：预览换块滑动期间传 `true`，提示不显示、防抖也不开始计时；
 * 放开后若还在 loading 就直接出，不再重新等一遍 `delay`——否则滑完还要再空一拍才看见转圈。
 */

import { useEffect, useRef, useState } from 'react';

/** 入参 `loading` 与是否压住（`hold`），返回提示是否该真的显示 */
export const useLoadingHint = (
  loading: boolean,
  delay: number,
  hold = false,
): boolean => {
  const [visible, setVisible] = useState(false);
  /** 这一支被压过：放开后跳过防抖直接出。只在 effect 里读写，不进渲染 */
  const heldRef = useRef(false);

  useEffect(() => {
    if (loading && hold) {
      heldRef.current = true;

      return undefined;
    }

    if (!loading) {
      return undefined;
    }

    /* 放开这一刻还在读盘：这一支已经被压过，直接出提示，不再重新计一遍防抖 */
    const wait = heldRef.current ? 0 : delay;
    const timer = setTimeout(() => setVisible(true), wait);

    return () => clearTimeout(timer);
  }, [delay, hold, loading]);

  return loading && visible;
};
