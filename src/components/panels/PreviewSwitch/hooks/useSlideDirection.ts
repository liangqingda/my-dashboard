import { useCallback, useState } from 'react';

import type { SlideDirection } from '@/utils/motion-slide';

/**
 * 换块方向的宿主侧状态：预览里「下一个 / 上一个」被点 / 按下的那一下记下方向，
 * 换块时作为 `PreviewSwitch` 的 `direction` 交给舞台。
 *
 * 为什么不让舞台自己判：只有两条时，前后翻的序号变化完全一样，按序号怎么比都会反；
 * 跳着点选时序号也说明不了意图。方向只有触发动作知道，所以统一从这里带过去：
 * - 步进（下一个 / 上一个、`[` `]`、`⌘←` `⌘→`）用 `stepWithDirection`，方向由按下的那颗键给；
 * - 跳选（选集、缩略图直接点某一条）用 `stepToward`，方向按目标在原位置的哪一边定。
 */
export const useSlideDirection = () => {
  const [direction, setDirection] = useState<SlideDirection>('next');

  /** 记下这一趟的方向再执行切换：两者在同一次事件里更新，换块那一帧读到的一定是这一趟的 */
  const stepWithDirection = useCallback(
    (next: SlideDirection, action: () => void) => {
      setDirection(next);
      action();
    },
    [],
  );

  /**
   * 跳着选：目标在后面就从右进、在前面就从左进。
   * 位置由触发处给（它才知道列表），舞台仍不自己比序号。
   */
  const stepToward = useCallback(
    (from: number, to: number, action: () => void) => {
      setDirection(to > from ? 'next' : 'prev');
      action();
    },
    [],
  );

  return [direction, stepWithDirection, stepToward] as const;
};
