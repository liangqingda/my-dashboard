/**
 * 页面内容区的纵向滚动位置：滚过一段距离后给出 `visible`，并能把当前那一个容器收回顶部。
 *
 * 为什么不用 `window` 的滚动位置：菜单页基本都是 `fill`（整页高度锁死在视口内），
 * 真正的滚动发生在页面内部的 `ScrollArea` / `FreeTable` 里，document 自己不动。
 * `scroll` 不冒泡，但在捕获阶段能看到内层容器的每一跳，所以这里挂在 `document` 的捕获阶段，
 * 一次覆盖「文档自己滚」与「页面里某块滚」两种形态。
 *
 * 只认落在页面内容根（`BasicLayout` 给内容容器打的 `data-page-scroll-root`）里的滚动：
 * 弹窗、程序坞窗口都经 portal 挂在文档级，落在根外，滚它们不该把「回到顶部」叫出来。
 *
 * 记的是「最后触发滚动的那一个容器」：点按钮就把它收回顶部，不做多容器联动。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { prefersReducedMotion } from '@/utils/motion-geometry';

/** 滚过这段距离才算「离开了顶部」：约半屏，只滚两下就弹按钮会显得太急 */
const SCROLLED_DISTANCE = 320;

/** 页面内容根的选择器，由 `BasicLayout` 的内容容器提供 */
const PAGE_SCROLL_ROOT_SELECTOR = '[data-page-scroll-root]';

/** 滚动位置连同「哪一页」一起记，换页后这份记录自动失效 */
type PageScroll = {
  /** 记下这份位置的页面 */
  pathname: string;
  /** 那一个滚动容器是否已滚过阈值 */
  scrolled: boolean;
};

/**
 * 页面内容区滚过阈值后返回 `visible: true`；`backToTop()` 把当前那一个滚动容器平滑收回顶部
 * （系统要求减少动效时直接到位）。
 */
export const usePageBackToTop = () => {
  const { pathname } = useLocation();
  const [scroll, setScroll] = useState<PageScroll>({
    pathname: '',
    scrolled: false,
  });
  /** 最后触发滚动的那一个容器：点按钮就把它收回顶部 */
  const scrollerRef = useRef<HTMLElement | null>(null);
  /** 页面内容根：懒查一次，整页重挂后按 `isConnected` 重找 */
  const rootRef = useRef<HTMLElement | null>(null);

  // 换页后这份记录跟当前页对不上，按钮自然回到隐藏，不必再开一个 effect 去清状态
  const visible = scroll.pathname === pathname && scroll.scrolled;

  useEffect(() => {
    let frame = 0;

    // 换页后旧容器已经不在，别拿它当「当前那一个」
    scrollerRef.current = null;

    const resolveScroller = (target: EventTarget | null): HTMLElement | null => {
      // 文档自己滚动时事件对象是 document，真正的滚动容器是根元素
      if (target === document) {
        return document.scrollingElement as HTMLElement | null;
      }

      return target instanceof HTMLElement ? target : null;
    };

    const isPageScroller = (scroller: HTMLElement): boolean => {
      if (scroller === document.scrollingElement) {
        return true;
      }

      if (rootRef.current === null || !rootRef.current.isConnected) {
        rootRef.current = document.querySelector<HTMLElement>(
          PAGE_SCROLL_ROOT_SELECTOR,
        );
      }

      return rootRef.current !== null && rootRef.current.contains(scroller);
    };

    // 滚动事件按帧连发：一帧只量一次，结果没变就原样返回那份状态，不触发重渲染
    const settle = () => {
      frame = 0;

      const scrolled =
        (scrollerRef.current?.scrollTop ?? 0) > SCROLLED_DISTANCE;

      setScroll((current) =>
        current.pathname === pathname && current.scrolled === scrolled
          ? current
          : { pathname, scrolled },
      );
    };

    const handleScroll = (event: Event) => {
      const scroller = resolveScroller(event.target);

      if (scroller === null || !isPageScroller(scroller)) {
        return;
      }

      scrollerRef.current = scroller;

      if (frame !== 0) {
        return;
      }

      frame = window.requestAnimationFrame(settle);
    };

    document.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('scroll', handleScroll, true);

      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [pathname]);

  const backToTop = useCallback(() => {
    const scroller = scrollerRef.current;

    if (scroller === null) {
      return;
    }

    scroller.scrollTo({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      top: 0,
    });
  }, []);

  return { backToTop, visible };
};
