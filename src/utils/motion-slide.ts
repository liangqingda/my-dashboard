/**
 * 「左右换位」的共用滑动：程序坞换窗与预览弹窗换条目走同一份几何与时长。
 *
 * 只在这里定义时长、起步遮挡距离、方向判定与动画本身：系统设置里的「切换动效」只决定用不用它，
 * 要调整滑动的手感就改这个文件，两边一起生效。起步遮挡距离可以按调用方给（程序坞压得
 * 更宽一档），默认值仍是预览换块的那一档。
 *
 * 方向语义：`next` 是往后翻——旧块向左滑出、新块从右侧滑入；`prev` 反过来。
 * 预览换块里旧块比新块先离场（240ms / 360ms）；程序坞换窗是「压着推」，两块同一条时间轴，
 * 旧块按 `SLIDE_IN_EASING` 跟着新块的位移走（见 `dock/utils/dock-motion`）。
 */

/* eslint-disable no-param-reassign -- 动画函数收到的参数就是待改写的 DOM 框体，写它的 style 是这套原语的职责 */
import { MOTION_EASING } from '@/utils/motion-easing';
import { prefersReducedMotion } from '@/utils/motion-geometry';
import { settleAnimation } from '@/utils/motion-settle';

/** 滑动方向 */
export type SlideDirection = 'next' | 'prev';

/**
 * 判一趟左右换位的方向：默认「序号变大即往后翻」，但首尾相接的列表往后翻时序号会从
 * 最后一个跳回第一个，只比大小会判反（用户按的是下一块，画面却按上一块的方向进）。
 *
 * 给了总条数时先把「往前走一步」认出来；其余情况仍按序号大小判，中途跳着点选
 * （列表里点第 3 条跳到第 8 条）维持原来的口径。
 *
 * @param previousIndex 上一块的序号（0 起、1 起都行，两者只要同一套）
 * @param index 这一块的序号
 * @param count 这一层的总条数；拿不到时不认贯穿
 */
export const resolveSlideDirection = (
  previousIndex: number,
  index: number,
  count?: number,
): SlideDirection => {
  /*
   * 只有两条时「往前一步」与「往后一步」是同一个位移，分不出意图，维持按序号大小判；
   * 三条起才没有歧义。
   */
  if (count !== undefined && count > 2) {
    const forward = ((index - previousIndex) % count + count) % count;

    if (forward === 1) {
      return 'next';
    }

    if (forward === count - 1) {
      return 'prev';
    }
  }

  return index >= previousIndex ? 'next' : 'prev';
};

/** 新块滑入的时长（毫秒） */
export const SLIDE_IN_DURATION = 360;

/** 旧块滑出的时长（毫秒）：必须短于新块，新块完全就位前旧块先离场 */
export const SLIDE_OUT_DURATION = 240;

/** 新块起步时与终位重叠的那一小条（像素）：不从屏外整块进来，先压住旧块再滑到位 */
export const SLIDE_EDGE = 56;

/** 旧块滑出时多走的那一小截（像素）：贴着边缘离场会留一条缝，多给一点保证干净 */
export const SLIDE_EXIT_PAD = 16;

/**
 * 新块滑入的缓动：换窗时旧块按同一条曲线跟着走，两块才在同一条时间轴上「压着推」。
 * 旧块的位移与新块对齐，所以这块曲线一改，两块的关系不变。
 */
export const SLIDE_IN_EASING = MOTION_EASING.emphasized;

/**
 * 新块的滑入起点：按自身宽度算，`next` 在右侧、`prev` 在左侧。
 *
 * @param width 滑入框的宽度（像素）
 * @param direction 滑动方向
 * @param edge 起步时压住旧块的宽度（像素），默认 `SLIDE_EDGE`
 */
export const slideEnterOffset = (
  width: number,
  direction: SlideDirection,
  edge = SLIDE_EDGE,
): number => {
  const distance = Math.max(width - edge, 0);

  return direction === 'next' ? distance : -distance;
};

/**
 * 旧块的滑出终点：`distance` 由调用方按「要离场多远」给（窗口按屏幕边缘算，预览按自身宽度算）。
 *
 * @param distance 离场距离（正数）
 * @param direction 滑动方向
 */
export const slideExitOffset = (
  distance: number,
  direction: SlideDirection,
): number => (direction === 'next' ? -distance : distance);

/**
 * 新块从「只露出 `edge`」的位置滑到原位；不带淡入淡出。
 *
 * 时长默认 `SLIDE_IN_DURATION`。程序坞换窗要按「两块同速」给时长：新窗只走
 * `width - edge` 这一段，和旧窗的行程不是同一个长度，固定时长就会让两块在半程换档。
 *
 * @param element 新块框体
 * @param direction 滑动方向
 * @param width 框体宽度（像素）
 * @param edge 起步时压住旧块的宽度（像素），默认 `SLIDE_EDGE`
 * @param duration 这一趟滑入的时长（毫秒），默认 `SLIDE_IN_DURATION`
 * @returns 动画句柄；要减少动效时返回 `null`（调用方按「没有动画」收场）
 */
export const playSlideIn = (
  element: HTMLElement,
  direction: SlideDirection,
  width: number,
  edge = SLIDE_EDGE,
  duration = SLIDE_IN_DURATION,
): Animation | null => {
  if (prefersReducedMotion()) {
    return null;
  }

  element.style.transformOrigin = 'center';
  element.style.willChange = 'transform';

  return element.animate(
    [
      {
        transform: `translate3d(${slideEnterOffset(width, direction, edge)}px, 0, 0)`,
      },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    {
      duration,
      easing: SLIDE_IN_EASING,
      fill: 'both',
    },
  );
};

/**
 * 旧块整块滑出。
 *
 * @param element 旧块框体
 * @param direction 滑动方向
 * @param distance 离场距离（正数），按左右边缘各差多少离场算
 * @returns 动画句柄；要减少动效时返回 `null`
 */
export const playSlideOut = (
  element: HTMLElement,
  direction: SlideDirection,
  distance: number,
): Animation | null => {
  if (prefersReducedMotion()) {
    return null;
  }

  element.style.transformOrigin = 'center';
  element.style.willChange = 'transform';

  return element.animate(
    [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: `translate3d(${slideExitOffset(distance, direction)}px, 0, 0)` },
    ],
    {
      duration: SLIDE_OUT_DURATION,
      easing: MOTION_EASING.exit,
      fill: 'both',
    },
  );
};

/** 一条滑动动画的收场：等它结束（`finished` 可能永不 settle，按时长兜底），再清掉内联几何 */
export const settleSlide = async (
  animation: Animation | null,
  duration: number,
): Promise<void> => {
  if (animation === null) {
    return;
  }

  await settleAnimation(animation, duration);
};

/** 剥掉一条滑动留下的内联几何：复用同一块框体（或保活实例）前必须清干净 */
export const clearSlideStyles = (element: HTMLElement): void => {
  element.style.removeProperty('transform');
  element.style.removeProperty('transform-origin');
  element.style.removeProperty('will-change');
};
/* eslint-enable no-param-reassign -- 文件结束，恢复默认规则 */
