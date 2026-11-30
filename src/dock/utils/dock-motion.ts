/**
 * 程序坞窗口的几何动画：从图标中心展开 / 收回到图标中心、左右滑动换窗、关闭淡出。
 *
 * 收放用「中心缩放 + 平移」：起点 / 终点是图标中心，窗口只是在那里由小长到大，
 * 不再做贴边漏斗，避免视觉上落到程序坞外面。
 */

/* eslint-disable no-param-reassign -- 动画函数收到的参数就是待改写的 DOM 框体，直接写它的 style 是这套工具的唯一职责 */
import { MOTION_EASING } from '@/utils/motion-easing';
import {
  clearSlideStyles,
  playSlideIn,
  SLIDE_EXIT_PAD,
  SLIDE_IN_DURATION,
  SLIDE_IN_EASING,
  settleSlide,
  slideEnterOffset,
  slideExitOffset,
} from '@/utils/motion-slide';
import type { SlideDirection } from '@/utils/motion-slide';
import { settleAnimation } from '@/utils/motion-settle';
import { prefersReducedMotion, shiftBetweenRects } from '@/utils/motion-geometry';

import {
  DOCK_DISMISS_DURATION,
  DOCK_PUSH_PRESS,
  DOCK_PUSH_TAIL_DURATION,
  DOCK_SHRINK_DURATION,
  DOCK_WINDOW_Z_INDEX,
} from '../constants';

/** 换窗方向：`next` 往程序坞后面翻（旧窗向左、新窗从右进），`prev` 反过来 */
export type DockSlideDirection = SlideDirection;

/** 旧窗离场层挂在 DOM 上的标记：兜底清理与交接都靠它认 */
const OUTGOING_ATTRIBUTE = 'data-dock-outgoing';

/** 换窗的交接位：点击那一刻造好旧窗离场层，等新窗的框体到位再一起播（一次只开一扇） */
let pendingOutgoing: HTMLElement | null = null;

/** 等若干帧，等 React 把程序坞项目 / 窗口挂进 DOM */
export const waitForFrames = async <T>(
  find: () => T | null,
  frames = 24,
): Promise<T | null> => {
  const attempt = async (remaining: number): Promise<T | null> => {
    const found = find();

    if (found !== null || remaining <= 1) {
      return found;
    }

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });

    return attempt(remaining - 1);
  };

  return attempt(Math.max(1, frames));
};

/** 同一 id 的弹窗根节点可能不止一个：关闭后组件库只卸载内容框，空壳根节点还在 DOM 里 */
const dockRootsOf = (id: string): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('[data-dock-surface]'),
].filter((candidate) => candidate.dataset.dockSurface === id);

/** 根节点里真挂着内容框：空壳（关掉的弹窗）没有 */
const hasContent = (root: HTMLElement): boolean =>
  root.querySelector('section[role="dialog"]') !== null;

/**
 * 窗口的根节点（含遮罩层）：只认挂着内容框的那一个；
 * 多个都挂着时取最后挂进 DOM 的——新窗总排在旧壳之后。
 */
export const findDockRoot = (id: string): HTMLElement | null => {
  const roots = dockRootsOf(id);

  return roots.findLast(hasContent) ?? roots.at(-1) ?? null;
};

/**
 * 窗口框体：入口是弹窗根节点上的 `data-dock-surface`；
 * Mantine 把内容框渲染成 `<section role="dialog">`，按它取动画对象。
 */
export const findDockSurface = (id: string): HTMLElement | null =>
  findDockRoot(id)?.querySelector<HTMLElement>('section[role="dialog"]') ?? null;

/** 程序坞里的一个项目 */
export const findDockItem = (id: string): HTMLElement | null => {
  const items = document.querySelectorAll<HTMLElement>('[data-dock-item]');
  const item = [...items].find((candidate) => candidate.dataset.dockItem === id);

  return item ?? null;
};

/**
 * 清掉框体上残留的动画与内联几何：取消还挂着的动画，剥掉 transform / will-change /
 * transform-origin / 透明度与指针事件。
 *
 * 只在**进入侧**（滑入 / 重新展开前）调：保活壳收起后仍留在 DOM 里，上一趟 `fill: both`
 * 终态缩放压在壳上，复用时先剥干净。退出侧播完不要调——剥回原样后 React 把壳藏成
 * `display:none` 之前可能先绘一帧完整大小、不透明的画面，就是收坞那一下闪动。
 */
export const clearSurfaceMotion = (content: HTMLElement): void => {
  content.getAnimations().forEach((animation) => animation.cancel());
  content.style.removeProperty('transform');
  content.style.removeProperty('transform-origin');
  content.style.removeProperty('will-change');
  content.style.removeProperty('opacity');
  content.style.removeProperty('pointer-events');
};

/**
 * 窗口 → 程序坞：真实框体由大缩到图标正中心。
 * 只作用于框体；遮罩由调用方同时淡出。
 */
export const shrinkWindowToDock = async (
  content: HTMLElement,
  id: string,
): Promise<void> => {
  if (prefersReducedMotion()) {
    return;
  }

  // 程序坞可能刚被自动展开：等目标图标真正露出来再量落点，不能退回右下角开关
  const item = await waitForFrames(() => {
    const candidate = findDockItem(id);

    return candidate !== null &&
      candidate.closest('[data-dock-open="true"]') !== null
      ? candidate
      : null;
  });

  if (item === null) {
    return;
  }

  const contentRect = content.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const { dx, dy, scale } = shiftBetweenRects(contentRect, itemRect);

  content.style.transformOrigin = 'center';
  content.style.willChange = 'transform, opacity';

  const animation = content.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      {
        offset: 0.72,
        opacity: 0.82,
        transform: `translate3d(${dx * 0.9}px, ${dy * 0.9}px, 0) scale(${scale * 1.12})`,
      },
      {
        opacity: 0.28,
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`,
      },
    ],
    {
      duration: DOCK_SHRINK_DURATION,
      easing: MOTION_EASING.exit,
      fill: 'both',
    },
  );

  await settleAnimation(animation, DOCK_SHRINK_DURATION, true);
};

/** 从程序坞移除当前窗：按弹窗默认的淡出，不做收坞位移 */
export const dismissWindow = async (content: HTMLElement): Promise<void> => {
  if (prefersReducedMotion()) {
    return;
  }

  const animation = content.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(0.98)' },
    ],
    {
      duration: DOCK_DISMISS_DURATION,
      easing: MOTION_EASING.standard,
      fill: 'both',
    },
  );

  await settleAnimation(animation, DOCK_DISMISS_DURATION, true);
};

/**
 * 新窗的滑动起点：`next` 从右边进，`prev` 从左边进。
 * 起点不是屏幕外，而是压进旧窗边缘 `DOCK_PUSH_PRESS` 的那一条，所以新窗一出现就压着旧窗。
 * 几何与缓动仍来自 `@/utils/motion-slide`（与预览换块同一份），只有压住的宽度宽一档。
 */
export const slideOffset = (
  content: HTMLElement,
  direction: DockSlideDirection,
): number =>
  slideEnterOffset(
    content.getBoundingClientRect().width,
    direction,
    DOCK_PUSH_PRESS,
  );

/**
 * 换窗时旧窗的离场层：克隆内容框、固定到原位置，**先停在原地**。
 *
 * 旧窗换完会被立即卸载，屏幕上得留着它给新窗推：所以这里只造一份克隆，
 * 谁来推、什么时候起步交给接手的新窗宿主（`takeWindowOutgoing` + `pushWindowIn`）——
 * 旧窗先动、新窗后到，就是「当前的先离开、下一个才过来」的来源。
 */
export const prepareWindowOutgoing = (source: HTMLElement | null): void => {
  // 上一次换窗的离场层没人接手（宿主整扇被换掉）：先摘掉，一次只留一份
  document
    .querySelectorAll<HTMLElement>(`[${OUTGOING_ATTRIBUTE}]`)
    .forEach((layer) => layer.remove());
  pendingOutgoing = null;

  if (source === null || prefersReducedMotion()) {
    return;
  }

  const rect = source.getBoundingClientRect();
  const clone = source.cloneNode(true) as HTMLElement;

  // 克隆只做画面：id / 坞标记一律摘掉，免得选择器、焦点再认到它
  clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
  clone.removeAttribute('data-dock-surface');
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('inert', '');
  clone.setAttribute(OUTGOING_ATTRIBUTE, '');
  clone.style.position = 'fixed';
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.maxWidth = 'none';
  clone.style.maxHeight = 'none';
  clone.style.margin = '0';
  clone.style.pointerEvents = 'none';
  clone.style.transformOrigin = 'center';
  // 旧窗垫在新窗口层的下边：新窗压着它推进来，而不是反过来盖住新窗
  clone.style.zIndex = String(DOCK_WINDOW_Z_INDEX - 1);
  clone.style.willChange = 'transform';
  // 组件库 / 内容的 CSS 过渡不能叠加到这条 Web Animation 上，否则旧窗会在结束后继续挪
  clone.style.transition = 'none';
  clone.style.animation = 'none';
  document.body.appendChild(clone);

  pendingOutgoing = clone;
};

/** 新窗宿主接手旧窗离场层：取走即清空交接位，播完由它销毁 */
export const takeWindowOutgoing = (): HTMLElement | null => {
  const layer = pendingOutgoing;

  pendingOutgoing = null;

  return layer;
};

/**
 * 换窗的「压着推」：新窗压到旧窗上，两块走同一条时间轴、同一段缓动——
 * 前段位移完全一致（新窗的左 / 右边就是推旧窗的那条边），旧窗整块被顶出去，
 * 新窗自己的位移就是旧窗的位移。
 *
 * 新窗只需要走到正中，旧窗却要滑到屏幕外，多出来的那一截屏幕边距放在新窗落定之后补完：
 * 前段两块同速，这一段是旧窗被推开后自己滑走的余程。
 *
 * @param incoming 新窗框体（调用方已把它摆到滑动起点）
 * @param outgoing 旧窗离场层；没造出来 / 减少动效时为 `null`
 */
export const pushWindowIn = async (
  incoming: HTMLElement,
  outgoing: HTMLElement | null,
  direction: DockSlideDirection,
): Promise<void> => {
  const { width } = incoming.getBoundingClientRect();
  const incomingAnimation = playSlideIn(
    incoming,
    direction,
    width,
    DOCK_PUSH_PRESS,
  );

  if (outgoing === null) {
    await settleSlide(incomingAnimation, SLIDE_IN_DURATION);
    clearSlideStyles(incoming);

    return;
  }

  // 旧窗跟着新窗走的这一段：位移与新窗完全一致，方向相反
  const contact = -slideEnterOffset(width, direction, DOCK_PUSH_PRESS);
  const rect = outgoing.getBoundingClientRect();
  const exit =
    direction === 'next'
      ? rect.right + SLIDE_EXIT_PAD
      : window.innerWidth - rect.left + SLIDE_EXIT_PAD;
  const tail = Math.max(exit - Math.abs(contact), 0);
  const duration = SLIDE_IN_DURATION + (tail > 0 ? DOCK_PUSH_TAIL_DURATION : 0);
  // 前段到「新窗落定」为止：旧窗的位移与新窗同一条曲线、同一段时长，两块才是压着走
  const outgoingKeyframes: Keyframe[] = [
    {
      offset: 0,
      easing: SLIDE_IN_EASING,
      transform: 'translate3d(0px, 0, 0)',
    },
    ...(tail > 0
      ? [
          {
            offset: SLIDE_IN_DURATION / duration,
            easing: SLIDE_IN_EASING,
            transform: `translate3d(${contact}px, 0, 0)`,
          },
        ]
      : []),
    {
      offset: 1,
      transform: `translate3d(${slideExitOffset(Math.abs(contact) + tail, direction)}px, 0, 0)`,
    },
  ];

  const outgoingAnimation = outgoing.animate(outgoingKeyframes, {
    duration,
    fill: 'both',
  });

  // 新窗先收场：它的动画一取消就会弹回起手几何，紧接着就在同一个微任务里把内联值剥掉
  await settleSlide(incomingAnimation, SLIDE_IN_DURATION);
  clearSlideStyles(incoming);
  await settleSlide(outgoingAnimation, duration);
  outgoing.remove();
};
/* eslint-enable no-param-reassign -- 文件结束，恢复默认规则 */
