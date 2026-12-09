/**
 * 滚动容器的边界判定：当前内容是否还没滚到底（下方还有看不到的内容）。
 *
 * 供「固定在底部的收尾行」判断要不要压一条边界阴影：没到底时提示底下还有内容，
 * 滚到底后阴影消失。判定只看滚动几何（`scrollTop + clientHeight` 与 `scrollHeight` 的差），
 * 不读文字、不缓存行位置——内容增删 / 折叠展开 / 窗口缩放都会改高度，靠监听重算最可靠。
 *
 * 与 `useActiveHeadingIndex` 同一套收口：滚动事件 passive 监听、rAF 合帧，
 * 挂载与窗口 resize 各补一次判定；卸载摘掉监听并取消未跑的帧。
 */

import { useEffect, useState } from 'react';

/** 底部还可滚动的容差（px）：不到 1px 的收尾余量不算「没到底」，避免边界阴影抖个不停 */
const BOTTOM_SLACK = 1;

/**
 * 订阅滚动容器，返回是否还没滚到底。
 *
 * @param container 滚动容器节点；挂载时为空，之后节点挂上再补判定
 * @returns `true` 表示下方还有未显示的内容；容器不可滚动 / 已到底时为 `false`
 */
export const useScrollEdge = (container: HTMLElement | null): boolean => {
  const [canScrollDown, setCanScrollDown] = useState(false);

  useEffect(() => {
    if (container === null) {
      return undefined;
    }

    let frame = 0;

    const measure = () => {
      const { scrollHeight, clientHeight, scrollTop } = container;
      const remaining = scrollHeight - clientHeight - scrollTop;

      setCanScrollDown((current) => {
        const next = remaining > BOTTOM_SLACK;

        return current === next ? current : next;
      });
    };

    const schedule = () => {
      if (frame !== 0) {
        return;
      }

      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    measure();
    container.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    // 内容异步补排 / 分类清单动态增删会改内容高度但不触发滚动：观察整棵子树的节点与尺寸变化
    const resizeObserver = new ResizeObserver(schedule);
    const mutationObserver = new MutationObserver(schedule);

    resizeObserver.observe(container);
    mutationObserver.observe(container, {
      childList: true,
      subtree: true,
    });

    return () => {
      container.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      resizeObserver.disconnect();
      mutationObserver.disconnect();

      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [container]);

  return canScrollDown;
};
