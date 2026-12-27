/**
 * 折叠块（`<details>`）里那段内容的点击行为：`expand` 在正文里展开，`modal` 单独开窗读。
 *
 * 与「同文档锚点」一样是「怎么看这篇文档」的偏好，不属于某一篇，所以记在 localStorage 里：
 * 换篇、关掉重开、刷新页面后都保持上次的样子。存储值不在枚举里（改版、被手工改坏）
 * 时由 `createChoiceFieldCodec` 回落到默认行为，不会渲染出一个不认识的状态。
 */

import { useStoredField } from '@/hooks/useStoredField';
import { createChoiceFieldCodec } from '@/utils/local-storage';

import type { DetailsBlockBehavior } from '../types';
import {
  DEFAULT_DETAILS_BLOCK_BEHAVIOR,
  DETAILS_BLOCK_BEHAVIORS,
  DETAILS_BLOCK_FIELD,
} from '../constants';
import { collapseOpenDetails } from '../utils/prose-navigation';

/** 存两档行为之一：缺失或不在枚举里都回落默认（原地展开） */
const BEHAVIOR_CODEC = createChoiceFieldCodec(
  DETAILS_BLOCK_BEHAVIORS,
  DEFAULT_DETAILS_BLOCK_BEHAVIOR,
);

/**
 * 主预览正文的选择器：`.prose` 同时是主预览与子区域预览正文的类名，
 * 这里只收最外层那一扇主预览，子预览窗叠在上面、它自己的折叠块按默认收着，不归这一档管。
 */
const PROSE_SELECTOR = '.prose';

/** header 的按钮与弹窗正文共用同一份行为值 */
export type DetailsBlockBehaviorState = {
  /** 当前点击行为 */
  behavior: DetailsBlockBehavior;
  /** 换一档行为（顺带写存储） */
  setBehavior: (behavior: DetailsBlockBehavior) => void;
};

/**
 * 管理折叠块里那段内容的点击行为。
 *
 * @param storageKey 主预览的偏好命名空间（这一项只挂在主预览上）
 * @returns 当前行为与切换动作（`DetailsBlockBehaviorState`）
 */
export const useDetailsBlockBehavior = (
  storageKey: string,
): DetailsBlockBehaviorState => {
  const [behavior, rawSetBehavior] = useStoredField(
    storageKey,
    DETAILS_BLOCK_FIELD,
    BEHAVIOR_CODEC,
  );

  /**
   * 切到「弹窗预览」时，把在「原地展开」档点开、还摊在主正文上的折叠块一并收起：
   * 这一档之后主正文里没有原地展开的入口，残留的摊开块只属于上一档的历史状态。
   * 主正文还没挂载（编辑态 / 加载中）时选择器找不到节点，跳过即可。
   */
  const setBehavior = (next: DetailsBlockBehavior) => {
    if (next === 'modal') {
      const mainProse = document.querySelector<HTMLElement>(PROSE_SELECTOR);

      collapseOpenDetails(mainProse);
    }

    rawSetBehavior(next);
  };

  return { behavior, setBehavior };
};
