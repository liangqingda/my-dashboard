/**
 * 加载提示的防抖：真的等超过 `delay` 毫秒还没就绪，才认为需要告诉用户「正在读取」。
 *
 * 本地视频再次打开通常几十到一百多毫秒就拿到元数据，没有这道门槛每回都会闪一下转圈；
 * 慢盘 / 云端占位文件这类真的慢的场景才让提示出现。
 * 这一支元素每次挂载只经历一次 loading → ready / error，`visible` 不必跨会话复位。
 */

import { useEffect, useState } from 'react';

/** 入参 `loading`，返回提示是否该真的显示 */
export const useLoadingHint = (loading: boolean, delay: number): boolean => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!loading) {
      return;
    }

    const timer = setTimeout(() => setVisible(true), delay);

    return () => clearTimeout(timer);
  }, [delay, loading]);

  return loading && visible;
};
