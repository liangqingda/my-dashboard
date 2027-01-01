/**
 * 置物架窗口的遮罩层：收放时的淡入 / 淡出。
 *
 * 框体是「神奇效果」，背景不能硬切：开窗时遮罩从透明长到原样，收窗时反过来，
 * 两者用同一段时长，才不会出现「窗口在飞、背景先没了」。
 */

import { MOTION_EASING } from '@/utils/motion-easing';
import { prefersReducedMotion } from '@/utils/motion-geometry';

/** 根节点里的遮罩元素（Mantine Overlay 的静态类名） */
export const findShelfOverlay = (root: HTMLElement | null): HTMLElement | null =>
  root?.querySelector<HTMLElement>('[class*="mantine-Overlay-root"]') ?? null;

/**
 * 清掉遮罩上残留的淡出动画与内联透明度：只在**进入侧**（滑入 / 重新展开前）调。
 * 保活壳复用同一个遮罩元素，上一趟 `fill: both` 终态 opacity 0 会压过内联样式，
 * 复用时先剥干净。退出侧播完不要调——剥回不透明后壳藏起前可能先绘一帧遮罩，造成闪动。
 */
export const clearShelfOverlay = (root: HTMLElement | null): void => {
  const overlay = findShelfOverlay(root);

  if (overlay === null) {
    return;
  }

  overlay.getAnimations().forEach((animation) => animation.cancel());
  overlay.style.removeProperty('opacity');
};

/** 遮罩跟着框体淡入 / 淡出；减少动态偏好时保持原样 */
export const fadeShelfOverlay = (
  root: HTMLElement | null,
  direction: 'in' | 'out',
  duration: number,
): void => {
  const overlay = findShelfOverlay(root);

  if (overlay === null || prefersReducedMotion()) {
    return;
  }

  overlay.getAnimations().forEach((animation) => animation.cancel());

  if (direction === 'in') {
    overlay.style.opacity = '0';
  }

  overlay.animate(
    [
      { opacity: direction === 'in' ? 0 : 1 },
      { opacity: direction === 'in' ? 1 : 0 },
    ],
    { duration, easing: MOTION_EASING.standard, fill: 'both' },
  );
};
