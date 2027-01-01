/**
 * 置物架窗口的几何动画：从图标中心展开 / 收回到图标中心、左右滑动换窗、关闭淡出。
 *
 * 收放用「中心缩放 + 平移」：起点 / 终点是图标中心，窗口只是在那里由小长到大，
 * 不再做贴边漏斗，避免视觉上落到置物架外面。
 */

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
import { shrinkToRectAnimation } from '@/utils/motion-shrink';
import { prefersReducedMotion } from '@/utils/motion-geometry';
import type { MotionRect } from '@/utils/motion-geometry';

import {
  SHELF_DISMISS_DURATION,
  SHELF_PUSH_DURATION,
  SHELF_PUSH_PRESS,
  SHELF_SHRINK_DURATION,
  SHELF_WINDOW_Z_INDEX,
} from '../constants';

/** 换窗方向：`next` 往置物架后面翻（旧窗向左、新窗从右进），`prev` 反过来 */
export type ShelfSlideDirection = SlideDirection;

/** 旧窗离场层挂在 DOM 上的标记：兜底清理与交接都靠它认 */
const OUTGOING_ATTRIBUTE = 'data-shelf-outgoing';

/** 换窗的交接位：点击那一刻造好旧窗离场层，等新窗的框体到位再一起播（一次只开一扇） */
let pendingOutgoing: HTMLElement | null = null;

/** 等若干帧，等 React 把置物架项目 / 窗口挂进 DOM */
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

/**
 * 这个 `data-shelf-surface` 该由谁提供：`shelf` 是置物架窗口自己的框体，`page` 是页面弹窗。
 * 两者可能同 id（页面里点开的那一条也收在架里），只看 id 会量到另一扇窗上去。
 */
export type ShelfSurfaceOwner = 'shelf' | 'page';

/** 同一 id 的弹窗根节点可能不止一个：关闭后组件库只卸载内容框，空壳根节点还在 DOM 里 */
const shelfRootsOf = (id: string, owner?: ShelfSurfaceOwner): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('[data-shelf-surface]')].filter(
    (candidate) =>
      candidate.dataset.shelfSurface === id &&
      (owner === undefined ||
        candidate.hasAttribute('data-shelf-window') === (owner === 'shelf')),
  );

/** 根节点里真挂着内容框：空壳（关掉的弹窗）没有 */
const hasContent = (root: HTMLElement): boolean =>
  root.querySelector('section[role="dialog"]') !== null;

/**
 * 窗口的根节点（含遮罩层）：只认挂着内容框的那一个；
 * 多个都挂着时取最后挂进 DOM 的——新窗总排在旧壳之后。
 *
 * `owner` 传了就只有这一种框体：置物架窗口的动画不能被同 id 的页面弹窗抢走，
 * 页面弹窗收起也一样（量到架窗上，收的就是另一扇）。
 */
export const findShelfRoot = (
  id: string,
  owner?: ShelfSurfaceOwner,
): HTMLElement | null => {
  const roots = shelfRootsOf(id, owner);

  return roots.findLast(hasContent) ?? roots.at(-1) ?? null;
};

/**
 * 窗口框体：入口是弹窗根节点上的 `data-shelf-surface`；
 * Mantine 把内容框渲染成 `<section role="dialog">`，按它取动画对象。
 */
export const findShelfSurface = (
  id: string,
  owner?: ShelfSurfaceOwner,
): HTMLElement | null =>
  findShelfRoot(id, owner)?.querySelector<HTMLElement>('section[role="dialog"]') ??
  null;

/** 置物架里的一个项目 */
export const findShelfItem = (id: string): HTMLElement | null => {
  const items = document.querySelectorAll<HTMLElement>('[data-shelf-item]');
  const item = [...items].find((candidate) => candidate.dataset.shelfItem === id);

  return item ?? null;
};

/**
 * 清掉框体上残留的动画与内联几何：取消还挂着的动画，剥掉 transform / will-change /
 * transform-origin / 透明度与指针事件。
 *
 * 只在**进入侧**（滑入 / 重新展开前）调：保活壳收起后仍留在 DOM 里，上一趟 `fill: both`
 * 终态缩放压在壳上，复用时先剥干净。退出侧播完不要调——剥回原样后 React 把壳藏成
 * `display:none` 之前可能先绘一帧完整大小、不透明的画面，就是收架那一下闪动。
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
 * 框体缩向一个矩形：曲线是公共那份（`@/utils/motion-shrink`，与页面弹窗关窗同一段动效），
 * 这里只补架窗自己的时长与「留终态」的收尾。只作用于框体；遮罩由调用方同时淡出。
 */
const shrinkWindowTo = (content: HTMLElement, target: MotionRect): Promise<void> =>
  settleAnimation(
    shrinkToRectAnimation(content, target, { duration: SHELF_SHRINK_DURATION }),
    SHELF_SHRINK_DURATION,
    true,
  );

/**
 * 架条已经摆定：露着，且图标都已挂进 DOM。
 *
 * 收窗时用来区分两种「找不到那一颗」：架条还没露出来（刚自动展开，再等几帧就有了），
 * 与架条已经摆定、但这一条不在条上——条上只摆后加入的若干条（`shelf-bar-entries`），
 * 架里有、条上没有的条目不会因为多等几帧就长出来，空等那 24 帧就是「关了没反应」。
 */
const shelfBarSettled = (): boolean => {
  const bar = document.querySelector<HTMLElement>('[data-shelf-open="true"]');

  return bar !== null && bar.querySelector('[data-shelf-item]') !== null;
};

/**
 * 窗口 → 置物架：真实框体由大缩到图标正中心（等图标真正露出来再量落点）。
 *
 * 返回有没有落到图标上：架条收着、又没打算为这一趟展开时没有落点，
 * 调用方据此退回原地淡出，别把窗停在原地等关。
 * **条上没有这一颗**（架里条目多于条上的格位）同样算没有落点，且不等——见 `shelfBarSettled`。
 */
export const shrinkWindowToShelf = async (
  content: HTMLElement,
  id: string,
): Promise<boolean> => {
  if (prefersReducedMotion()) {
    return true;
  }

  const findVisible = (): HTMLElement | null => {
    const candidate = findShelfItem(id);

    return candidate !== null &&
      candidate.closest('[data-shelf-open="true"]') !== null
      ? candidate
      : null;
  };

  // 置物架可能刚被自动展开：等目标图标真正露出来再量落点，不能退回右下角开关
  const item = findVisible() ?? (shelfBarSettled() ? null : await waitForFrames(findVisible));

  if (item === null) {
    return false;
  }

  await shrinkWindowTo(content, item.getBoundingClientRect());

  return true;
};

/**
 * 窗口 → 页面上那一格（页面里点开的条目的当前一条）：框体缩回列表上那颗瓦片 / 点击处。
 * 页面唤起的架窗关掉时走这一条，而不是缩回置物架图标（那是「收进架里」的说法），
 * 也不是 `dismissWindow` 那样原地淡出——那看着就是「关掉时没有回去的动画」。
 */
export const shrinkWindowToPoint = async (
  content: HTMLElement,
  target: MotionRect,
): Promise<void> => {
  if (prefersReducedMotion()) {
    return;
  }

  await shrinkWindowTo(content, target);
};

/** 从置物架移除当前窗：按弹窗默认的淡出，不做收架位移 */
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
      duration: SHELF_DISMISS_DURATION,
      easing: MOTION_EASING.standard,
      fill: 'both',
    },
  );

  await settleAnimation(animation, SHELF_DISMISS_DURATION, true);
};

/**
 * 新窗的滑动起点：`next` 从右边进，`prev` 从左边进。
 * 起点不是屏幕外，而是压进旧窗边缘 `SHELF_PUSH_PRESS` 的那一条，所以新窗一出现就压着旧窗。
 * 几何与缓动仍来自 `@/utils/motion-slide`（与预览换块同一份），只有压住的宽度宽一档。
 */
export const slideOffset = (
  content: HTMLElement,
  direction: ShelfSlideDirection,
): number =>
  slideEnterOffset(
    content.getBoundingClientRect().width,
    direction,
    SHELF_PUSH_PRESS,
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

  // 克隆只做画面：id / 架标记一律摘掉，免得选择器、焦点再认到它
  clone.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
  clone.removeAttribute('data-shelf-surface');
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
  clone.style.zIndex = String(SHELF_WINDOW_Z_INDEX - 1);
  clone.style.willChange = 'transform';
  // 组件库 / 内容的 CSS 过渡不能叠加到这条 Web Animation 上，否则旧窗会在结束后继续挪
  clone.style.transition = 'none';
  clone.style.animation = 'none';
  document.body.appendChild(clone);

  pendingOutgoing = clone;
};

/** 换窗那一刻的旧窗离场层：框体只认架窗自己那扇（同 id 的页面弹窗不是它） */
export const prepareShelfWindowOutgoing = (id: string | null): void => {
  prepareWindowOutgoing(id === null ? null : findShelfSurface(id, 'shelf'));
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
 * 新窗只需要走到正中，旧窗却要滑到屏幕外，多出来的那一截屏幕边距放在新窗落定之后补完。
 * **两块必须自始至终同速**：两截时长按同一个速度算，速度由「这一趟最长的行程」
 * 与 `SHELF_PUSH_DURATION` 定。等宽的两个窗（视频 / 阅读窗都是 980）算出来几乎就是
 * 原来的 360 + 160；宽度不同时，旧窗也不再在末段突然加速或变慢。
 *
 * @param incoming 新窗框体（调用方已把它摆到滑动起点）
 * @param outgoing 旧窗离场层；没造出来 / 减少动效时为 `null`
 */
export const pushWindowIn = async (
  incoming: HTMLElement,
  outgoing: HTMLElement | null,
  direction: ShelfSlideDirection,
): Promise<void> => {
  const { width } = incoming.getBoundingClientRect();

  if (outgoing === null) {
    const alone = playSlideIn(incoming, direction, width, SHELF_PUSH_PRESS);

    await settleSlide(alone, SLIDE_IN_DURATION);
    clearSlideStyles(incoming);

    return;
  }

  /** 新窗要走的路：从压进旧窗边缘的那一条走到正中 */
  const front = Math.abs(slideEnterOffset(width, direction, SHELF_PUSH_PRESS));
  // 旧窗跟着新窗走的这一段：位移与新窗完全一致，方向相反
  const contact = direction === 'next' ? -front : front;
  const rect = outgoing.getBoundingClientRect();
  /** 旧窗要整块出屏还得走多远：屏幕边距 + 自身宽度 + 出屏余量 */
  const exit =
    direction === 'next'
      ? rect.right + SLIDE_EXIT_PAD
      : window.innerWidth - rect.left + SLIDE_EXIT_PAD;
  /*
   * 一趟里最长的是谁就走谁的行程：短视频这种窄新窗走 347px、宽旧窗要走 1262px 时，
   * 速度按 1262px 定，新窗于是先落定（143ms）、旧窗再匀速走完——不是前半段快、末段被甩。
   */
  const speed = Math.max(front, exit) / SHELF_PUSH_DURATION;
  const incomingDuration = front / speed;
  const outgoingDuration = exit / speed;
  /** 旧窗是不是在新窗落定后还有余程要补 */
  const trailing = outgoingDuration > incomingDuration;

  const incomingAnimation = playSlideIn(
    incoming,
    direction,
    width,
    SHELF_PUSH_PRESS,
    incomingDuration,
  );

  // 前段到「新窗落定」为止：旧窗的位移与新窗同一条曲线、同一段时长，两块才是压着走
  const outgoingKeyframes: Keyframe[] = [
    {
      offset: 0,
      easing: SLIDE_IN_EASING,
      transform: 'translate3d(0px, 0, 0)',
    },
    ...(trailing
      ? [
          {
            offset: incomingDuration / outgoingDuration,
            easing: SLIDE_IN_EASING,
            transform: `translate3d(${contact}px, 0, 0)`,
          },
        ]
      : []),
    {
      offset: 1,
      transform: `translate3d(${slideExitOffset(exit, direction)}px, 0, 0)`,
    },
  ];

  const outgoingAnimation = outgoing.animate(outgoingKeyframes, {
    duration: outgoingDuration,
    fill: 'both',
  });

  // 新窗先收场：它的动画一取消就会弹回起手几何，紧接着就在同一个微任务里把内联值剥掉
  await settleSlide(incomingAnimation, incomingDuration);
  clearSlideStyles(incoming);
  await settleSlide(outgoingAnimation, outgoingDuration);
  outgoing.remove();
};
