/**
 * 控制栏那两颗箭头与方括号键的去向：按已存的 `arrowMode`，是快进 / 后退，还是翻上 / 下一段。
 *
 * 参数在弹窗「没有当前条就什么都不画」之前就齐了，所以按 hook 放在提前返回之上调用；
 * 两件事收在一起，是因为它们是同一组键位的两种语义，标题也跟着一起换：
 * - 翻篇方向由按下的那一下明说（`stepWithDirection`），这里不按序号猜；
 * - 置物架窗里方括号不翻篇（那套键位切置物架窗口去了），提示串直接给空，标签里也就不带括号。
 */

import type { FreeModalSeekDirection } from '@/components/modals/FreeModal/types';
import type { SlideDirection } from '@/utils/motion-slide';

import type { VideoArrowMode } from '../constants';
import type { VideoPreviewItem } from '../types';

type UseVideoStepNavOptions = {
  /** 方向键归媒体还是翻篇 */
  arrowMode: VideoArrowMode;
  /** 点图标打开的架窗：方括号切置物架窗口，不翻篇 */
  shelfWindow: boolean;
  /** 当前条在列表里的位置 */
  index: number;
  items: readonly VideoPreviewItem[];
  onSelect: (id: string) => void;
  seekBy: (direction: FreeModalSeekDirection) => void;
  seekStep: number;
  stepToward: (from: number, to: number, action: () => void) => void;
  stepWithDirection: (direction: SlideDirection, action: () => void) => void;
};

export const useVideoStepNav = ({
  arrowMode,
  shelfWindow,
  index,
  items,
  onSelect,
  seekBy,
  seekStep,
  stepToward,
  stepWithDirection,
}: UseVideoStepNavOptions) => {
  const previousItem = index > 0 ? items[index - 1] : null;
  const nextItem = index < items.length - 1 ? items[index + 1] : null;
  const stepSeek = arrowMode === 'seek';
  const bracketHint = (keys: string) => (shelfWindow ? '' : `（${keys}）`);

  /** 翻篇的方向跟着这一下：下一条给 `next`，上一条给 `prev` */
  const navBackward = previousItem
    ? () => stepWithDirection('prev', () => onSelect(previousItem.id))
    : null;
  const navForward = nextItem
    ? () => stepWithDirection('next', () => onSelect(nextItem.id))
    : null;
  const stepBackward = stepSeek ? () => seekBy('backward') : navBackward;
  const stepForward = stepSeek ? () => seekBy('forward') : navForward;
  const stepPreviousLabel = stepSeek
    ? `后退 ${seekStep} 秒（←）`
    : `上一个视频${bracketHint('[')}`;
  const stepNextLabel = stepSeek
    ? `前进 ${seekStep} 秒（→）`
    : `下一个视频${bracketHint(']')}`;

  return {
    /** 选集里直接点某一条：跳选的方向按目标在原位置的哪一边定（舞台不自己比序号） */
    jumpToItem: (id: string) =>
      stepToward(index, items.findIndex((item) => item.id === id), () =>
        onSelect(id),
      ),
    /** 方括号键位提示：方向键快进时翻篇只剩方括号，tooltip 跟着改口径 */
    navShortcutHint: stepSeek ? '[ · ]' : '[ / ← · ] / →',
    /** 播放器控制栏的两颗箭头：seek / 翻篇两种语义已按 `arrowMode` 定好 */
    playerNav: {
      nextLabel: stepNextLabel,
      onNext: stepForward,
      onPrevious: stepBackward,
      previousLabel: stepPreviousLabel,
    },
  };
};
