/**
 * 弹窗开合动画的 WAAPI 实现：找框体、从打开点长大、缩回打开点、遮罩同步淡出。
 *
 * 与「什么时候播」分开：时序（打开、关闭、第一帧就打开时等框体出现）在 `useModalMotion.ts`，
 * 这里只负责对框体动 transform / opacity，不动布局。
 */

/* eslint-disable no-param-reassign -- 这里收到的参数就是待改写的弹窗框体，直接写它的 style 是这套动画的唯一职责 */
import { MOTION_EASING } from '@/utils/motion-easing';
import { settleAnimation } from '@/utils/motion-settle';
import { prefersReducedMotion, shiftBetweenRects } from '@/utils/motion-geometry';
import type { MotionRect } from '@/utils/motion-geometry';
import { resolveOriginRect } from '@/utils/pointer-origin';
import type { PointerOrigin } from '@/utils/pointer-origin';

import {
  MODAL_ENTER_DURATION,
  MODAL_EXIT_DURATION,
  MODAL_FADE_DURATION,
  MODAL_MIN_ORIGIN_SCALE,
  MODAL_OVERLAY_SELECTOR,
  MODAL_SURFACE_ATTRIBUTE,
  MODAL_SURFACE_SELECTOR,
} from '../constants';

/**
 * 动画框体：同一 id 的根节点里只认真挂着内容框的那个。
 * 关掉的弹窗组件库会留下空壳根节点，空壳带着标记会让下一次开窗量到空壳、整段动画被跳过。
 */
const findRoot = (surfaceId: string): HTMLElement | null => {
  const roots = [
    ...document.querySelectorAll<HTMLElement>(`[${MODAL_SURFACE_ATTRIBUTE}]`),
  ].filter((root) => root.dataset.motionSurface === surfaceId);

  return (
    roots.findLast((root) => root.querySelector(MODAL_SURFACE_SELECTOR) !== null) ??
    null
  );
};

const findContent = (surfaceId: string): HTMLElement | null =>
  findRoot(surfaceId)?.querySelector<HTMLElement>(MODAL_SURFACE_SELECTOR) ?? null;

/** 打开动画收尾：去掉临时内联样式再取消动画，避免 `fill: both` 的终态一直挂在框体上 */
const restoreContent = (content: HTMLElement, animation: Animation): void => {
  content.style.removeProperty('opacity');
  content.style.removeProperty('pointer-events');
  content.style.removeProperty('transform-origin');
  content.style.removeProperty('will-change');
  animation.cancel();
};

const fadeIn = (content: HTMLElement): Animation => {
  content.style.opacity = '0';
  content.style.removeProperty('pointer-events');

  const animation = content.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: MODAL_FADE_DURATION,
    easing: MOTION_EASING.standard,
    fill: 'both',
  });

  void settleAnimation(animation, MODAL_FADE_DURATION).then(() => {
    restoreContent(content, animation);
  });

  return animation;
};

/** 从打开点长大：起点是触发元素本身的矩形，中心对齐后一路放大到终态 */
const growFromOrigin = (content: HTMLElement, origin: MotionRect): Animation => {
  const contentRect = content.getBoundingClientRect();
  const { dx, dy, scale } = shiftBetweenRects(contentRect, origin);
  const startScale = Math.min(Math.max(scale, MODAL_MIN_ORIGIN_SCALE), 1);

  content.style.opacity = '0';
  content.style.transformOrigin = 'center';
  content.style.willChange = 'transform, opacity';
  content.style.removeProperty('pointer-events');

  const animation = content.animate(
    [
      {
        opacity: 0.2,
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${startScale})`,
      },
      {
        offset: 0.68,
        opacity: 0.92,
        transform: 'translate3d(0, 0, 0) scale(1.012)',
      },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
    ],
    {
      duration: MODAL_ENTER_DURATION,
      easing: MOTION_EASING.standard,
      fill: 'both',
    },
  );

  void settleAnimation(animation, MODAL_ENTER_DURATION).then(() => {
    restoreContent(content, animation);
  });

  return animation;
};

export const animateEnter = (
  surfaceId: string,
  origin: PointerOrigin | null,
): Animation | null => {
  const content = findContent(surfaceId);

  if (content === null) {
    return null;
  }

  /*
   * 先擦掉上一趟收窗留下的痕迹（收坞不卸载的窗会带着 `fill: both` 的动画与内联值再来一遍）：
   * 取消动画后还它原样，`prefersReducedMotion` 直接放行时也不会停在半透明的收窗终态上。
   */
  content.getAnimations().forEach((animation) => animation.cancel());
  content.style.removeProperty('opacity');
  content.style.removeProperty('pointer-events');
  content.style.removeProperty('transform-origin');
  content.style.removeProperty('will-change');

  /*
   * 遮罩同理：上一趟收窗的淡出动画（`fill: both` 停在 0）还压着它，
   * 不取消的话窗重新展开时背景不会回来——收坞不卸载的窗会复用同一个遮罩元素。
   */
  const overlay =
    findRoot(surfaceId)?.querySelector<HTMLElement>(MODAL_OVERLAY_SELECTOR) ??
    null;

  if (overlay !== null) {
    overlay.getAnimations().forEach((animation) => animation.cancel());
    overlay.style.removeProperty('opacity');
  }

  if (prefersReducedMotion()) {
    return null;
  }

  return origin === null ? fadeIn(content) : growFromOrigin(content, origin.rect);
};

/** 遮罩跟着框体一起退：否则窗在缩、背景先没了 */
const fadeOverlay = (root: HTMLElement): void => {
  const overlay = root.querySelector<HTMLElement>(MODAL_OVERLAY_SELECTOR);

  if (overlay === null) {
    return;
  }

  overlay.getAnimations().forEach((animation) => animation.cancel());

  const start = Number.parseFloat(getComputedStyle(overlay).opacity);

  overlay.animate(
    [{ opacity: Number.isFinite(start) ? start : 1 }, { opacity: 0 }],
    { duration: MODAL_EXIT_DURATION, easing: MOTION_EASING.standard, fill: 'both' },
  );
};

const fadeOut = (content: HTMLElement): Animation => {
  const start = Number.parseFloat(getComputedStyle(content).opacity);

  return content.animate(
    [{ opacity: Number.isFinite(start) ? start : 1 }, { opacity: 0 }],
    { duration: MODAL_EXIT_DURATION, easing: MOTION_EASING.standard, fill: 'both' },
  );
};

/** 缩回打开点：反向走「长大」的三段，落点按目标此刻的位置算 */
const shrinkToOrigin = (content: HTMLElement, origin: MotionRect): Animation => {
  const contentRect = content.getBoundingClientRect();
  const { dx, dy, scale } = shiftBetweenRects(contentRect, origin);
  const endScale = Math.max(scale, MODAL_MIN_ORIGIN_SCALE);

  content.style.transformOrigin = 'center';
  content.style.willChange = 'transform, opacity';

  return content.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      {
        offset: 0.72,
        opacity: 0.82,
        transform: `translate3d(${dx * 0.9}px, ${dy * 0.9}px, 0) scale(${endScale * 1.12})`,
      },
      {
        opacity: 0.28,
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${endScale})`,
      },
    ],
    {
      duration: MODAL_EXIT_DURATION,
      easing: MOTION_EASING.exit,
      fill: 'both',
    },
  );
};

export const playExit = async (
  surfaceId: string,
  origin: PointerOrigin | null,
): Promise<void> => {
  if (prefersReducedMotion()) {
    return;
  }

  const root = findRoot(surfaceId);
  const content =
    root?.querySelector<HTMLElement>(MODAL_SURFACE_SELECTOR) ?? null;

  if (root === null || content === null) {
    return;
  }

  content.getAnimations().forEach((animation) => animation.cancel());
  content.style.pointerEvents = 'none';
  fadeOverlay(root);

  const target = resolveOriginRect(origin);
  const animation =
    target === null ? fadeOut(content) : shrinkToOrigin(content, target);

  await settleAnimation(animation, MODAL_EXIT_DURATION, true);

  /*
   * 不能取消回原样：`onClose` 之后的卸载不是同一帧完成的，中途回弹会闪一帧终态。
   * 收起后停在透明上，等下一次打开时由开窗动画重新接管。
   */
  animation.cancel();
  content.style.opacity = '0';
  content.style.removeProperty('transform-origin');
  content.style.removeProperty('will-change');
};

/**
 * 第一帧就打开时，框体内容还不在 DOM 里：组件库的过渡把内容装进来是在挂载后的 effect 中，
 * 本组件的布局阶段还查不到框体。这时候开窗动画会整个被跳过、框体以终态直接露出——用户看到
 * 的就是「先闪一屏完整框体」。盯住 DOM 等它出现，回调在绘制前跑完，动画起点仍在第一帧生效。
 */
export const watchForContent = (
  surfaceId: string,
  play: () => Animation | null,
  signal: { current: Animation | null },
): (() => void) => {
  const observer = new MutationObserver(() => {
    if (signal.current !== null) {
      return;
    }

    const content = findContent(surfaceId);

    if (content === null) {
      return;
    }

    signal.current = play();
    observer.disconnect();
  });

  observer.observe(document.body, { childList: true, subtree: true });

  return () => observer.disconnect();
};

/* eslint-enable no-param-reassign -- 文件结束，恢复默认规则 */
