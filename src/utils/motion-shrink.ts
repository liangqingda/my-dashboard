/**
 * 关窗时「缩回落点」的那一段曲线：框体从当前位置缩向一个目标矩形
 * （列表里的一格瓦片 / 一行、程序坞图标都走这一个动作）。
 *
 * 页面弹窗与程序坞窗口共用这一份——两边的「从哪一点长出来」各自实现（弹窗从指针来源长、
 * 坞窗从图标中心展开），但「关掉时看着回到哪一格」理应是同一段动效。几何算式仍来自
 * `motion-geometry` 的 `shiftBetweenRects`，这里只补「缩」的三段：先轻微回弹、再收到目标、
 * 透明度跟着退。
 *
 * 只负责搭动画，不等它播完：时长由调用方给（弹窗与坞窗各用自己的常量），收尾（要不要留终态）
 * 归 `motion-settle`。
 */

/* eslint-disable no-param-reassign -- 收到的参数就是待改写的框体，直接写它的 style 是这段动画的唯一职责 */
import { MOTION_EASING } from './motion-easing';
import { shiftBetweenRects } from './motion-geometry';
import type { MotionRect } from './motion-geometry';

type ShrinkOptions = {
  /** 整段时长（毫秒） */
  duration: number;
  /** 缩放的下限：目标比框体小得多时，别缩成一个看不见的点 */
  minScale?: number;
};

export const shrinkToRectAnimation = (
  content: HTMLElement,
  target: MotionRect,
  { duration, minScale = 0 }: ShrinkOptions,
): Animation => {
  const contentRect = content.getBoundingClientRect();
  const { dx, dy, scale } = shiftBetweenRects(contentRect, target);
  const endScale = Math.max(scale, minScale);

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
      duration,
      easing: MOTION_EASING.exit,
      fill: 'both',
    },
  );
};

/* eslint-enable no-param-reassign -- 文件结束，恢复默认规则 */
