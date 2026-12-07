/**
 * 坞窗底下那枚箭头指在哪：横向对住程序坞里**当前激活的那颗图标**，纵向贴着框体底边。
 *
 * 两头都用布局数值，不拿框体的 `getBoundingClientRect()`：开窗 / 收起是作用在框体上的
 * transform，含着它量会把箭头带着一起缩放、一起飘。所以纵向取框体的
 * `offsetTop + offsetHeight`（相对内层定位容器），横向反过来取图标的
 * `getBoundingClientRect()` 中心——指针放大只改图标的 transform，中心不跟着动。
 *
 * 量不到就先不画：图标（坞条收着、那一格还在虚位里）、框体（还没挂出来）任缺一头都返回
 * `null`；框体是组件库在挂载后的 effect 里才装进 DOM 的，所以要等几帧。
 */

import { useLayoutEffect, useRef, useState } from 'react';

import { DOCK_ARROW_EDGE_INSET } from '@/dock/constants';
import { useDockOptional } from '@/dock/hooks/useDock';
import { findDockItem, findDockSurface } from '@/dock/utils/dock-motion';

/** 箭头锚点：`x` 是视口横坐标，`bottom` 是框体底边距视口底的距离（px） */
export type DockArrowAnchor = {
  x: number;
  bottom: number;
};

type UseDockArrowAnchorOptions = {
  /** 只在「从图标打开的坞窗、非全屏、开着」时才量 */
  enabled: boolean;
  /** 找框体用的窗身份：与开合动画同一份（`dock.surfaceId ?? dock.id`） */
  surfaceId?: string;
};

/** 框体晚一个 effect 才进 DOM：最多等这么多帧，等不到就当这一趟没有箭头 */
const MEASURE_RETRY_FRAMES = 20;

export const useDockArrowAnchor = ({
  enabled,
  surfaceId,
}: UseDockArrowAnchorOptions): DockArrowAnchor | null => {
  const dock = useDockOptional();
  const entryId = dock?.activeEntryId ?? null;
  const entries = dock?.entries;
  const active =
    enabled &&
    dock?.dockOpen === true &&
    entryId !== null &&
    surfaceId !== undefined;

  const [anchor, setAnchor] = useState<DockArrowAnchor | null>(null);
  /** 上一次量到的值：指针放大 / 窗口拖动会高频进这里，值没变就别重渲染 */
  const anchorRef = useRef<DockArrowAnchor | null>(null);

  useLayoutEffect(() => {
    if (!active) {
      return undefined;
    }

    let disposed = false;
    let frame = 0;
    let retries = 0;
    let observer: ResizeObserver | null = null;

    const hide = () => {
      if (anchorRef.current === null) {
        return;
      }

      anchorRef.current = null;
      setAnchor(null);
    };

    /**
     * 框体脚下正在播动画（开窗长大 / 收起缩小 / 坞内滑动换窗）：先把箭头收掉，
     * 等它落地再量。不收的话箭头留在原地看窗自己飞，像两件不相干的东西。
     */
    const settleFirst = (content: HTMLElement): boolean => {
      const running = content
        .getAnimations()
        .filter((animation) => animation.playState === 'running');

      if (running.length === 0) {
        return false;
      }

      hide();
      void Promise.all(
        running.map((animation) => animation.finished.catch(() => undefined)),
      ).then(() => {
        attempt();
      });

      return true;
    };

    const measure = (): boolean => {
      if (disposed) {
        return false;
      }

      const content = findDockSurface(surfaceId, 'dock');
      const icon = findDockItem(entryId);
      const container = content?.offsetParent;

      if (
        content === null ||
        icon === null ||
        !(container instanceof HTMLElement)
      ) {
        return false;
      }

      if (settleFirst(content)) {
        return true;
      }

      const containerRect = container.getBoundingClientRect();
      const left = containerRect.left + content.offsetLeft;
      const width = content.offsetWidth;
      const bottomEdge =
        containerRect.top + content.offsetTop + content.offsetHeight;
      const iconRect = icon.getBoundingClientRect();
      const iconCenter = iconRect.left + iconRect.width / 2;
      /* 图标在窗外面（窄窗 + 靠边的图标）时压回框体里，箭头不能被截在框体边上 */
      const inset = Math.min(DOCK_ARROW_EDGE_INSET, width / 2);
      const x = Math.round(
        Math.min(Math.max(iconCenter, left + inset), left + width - inset),
      );
      const bottom = Math.round(containerRect.bottom - bottomEdge);
      const last = anchorRef.current;

      if (last === null || last.x !== x || last.bottom !== bottom) {
        anchorRef.current = { bottom, x };
        setAnchor({ bottom, x });
      }

      if (observer === null) {
        observer = new ResizeObserver(() => {
          measure();
        });
        /* 框体尺寸会变（图片 / 视频按比例收框、正文换篇）：跟着重量一次 */
        observer.observe(content);
      }

      return true;
    };

    const attempt = () => {
      if (measure() || disposed || retries >= MEASURE_RETRY_FRAMES) {
        return;
      }

      retries += 1;
      frame = requestAnimationFrame(attempt);
    };

    attempt();
    window.addEventListener('resize', attempt);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', attempt);
    };
  }, [active, entries, entryId, surfaceId]);

  /* 关着的这一趟不留旧值：全屏、坞条收起、换窗的间隙都不该有一枚指向旧位置的箭头 */
  return active ? anchor : null;
};
