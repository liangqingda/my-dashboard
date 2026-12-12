/**
 * 铺满档在这一窗里成不成立：**开窗那一刻**坞条露没露出来定，这一窗开着期间不再翻。
 *
 * 坞条露着 → 框体铺满它上方那一整块；坞条收着或坞里空着 → 回到统一之前那一档
 * （上下同一档留白、宽度走 `size`、框体居中），底部不为一条看不见的坞条空出位置。
 *
 * 不跟随开窗期间的开合：收进程序坞前会先把坞条展开去量图标落点，跟着翻会让框体
 * 在缩小动画开始前先弹成全宽，看着像窗自己变大了一下。
 */

import { useLayoutEffect, useRef, useState } from 'react';

import { useDockBarShown } from '@/dock/hooks/useDockBarShown';

export const useFillFrameAtOpen = (opened: boolean): boolean => {
  const dockBarShown = useDockBarShown();
  const [fill, setFill] = useState(dockBarShown);
  /** 上一轮的开合：只在「刚打开」这一下取一次当时的坞条状态 */
  const wasOpen = useRef(opened);

  useLayoutEffect(() => {
    if (opened && !wasOpen.current) {
      /* 定档要用打开那一刻的坞条状态：渲染里读它得配 ref 并二次渲染，layout 阶段落 state 首帧就是对的 */
      setFill(dockBarShown);
    }

    wasOpen.current = opened;
  }, [dockBarShown, opened]);

  return fill;
};
