/**
 * 「回到顶部」：只认给定作用域里的滚动，滚过一段距离后给出 `visible`，
 * `backToTop()` 把最后触发滚动的那一个容器平滑收回顶部。
 *
 * 为什么不用 `window` 的滚动位置：页面基本是 `fill`（整页高度锁死在视口内），真正的滚动发生在
 * 内部的 `ScrollArea` / `FreeTable` / `article` 里，document 自己不动；弹窗同理，正文自己滚。
 * `scroll` 不冒泡，但在捕获阶段能看到内层容器的每一跳，所以这里挂在 `document` 的捕获阶段，
 * 一次覆盖「文档自己滚」与「某块自己滚」两种形态。
 *
 * 作用域是判据的另一半：页面取内容根（`data-page-scroll-root`），弹窗取框体根节点。
 * 弹窗、程序坞窗口都经 portal 挂在文档级，滚另一处不该把这一处的按钮叫出来。
 *
 * 记的是「最后触发滚动的那一个容器」：点按钮就把它收回顶部，不做多容器联动。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { prefersReducedMotion } from '@/utils/motion-geometry';

/** 滚过这段距离才算「离开了顶部」：约半屏，只滚两下就弹按钮会显得太急 */
const SCROLLED_DISTANCE = 320;

/** 滚动位置连同「属于哪一份记录」一起记，换页 / 换篇后这份记录自动失效 */
type BackToTopScroll = {
  /** 记下这份位置的那一份记录（页面路由这类；弹窗自己按开关卸载，不需要） */
  key: string;
  /** 那一个滚动容器是否已滚过阈值 */
  scrolled: boolean;
};

type UseBackToTopOptions = {
  /** 作用域根：只有滚动容器落在这块里面才算 */
  getRoot: () => HTMLElement | null;
  /** 文档自己滚动算不算：页面内容区算，弹窗里不算（遮罩外的滚动不该叫出按钮） */
  includeDocumentScroll?: boolean;
  /** 这份记录属于哪一页：一变就作废，按钮回到隐藏（换页后不继承上一页的位置） */
  resetKey?: string;
};

/**
 * 作用域内滚过阈值后返回 `visible: true`；`backToTop()` 把当前那一个滚动容器平滑收回顶部
 * （系统要求减少动效时直接到位）。
 */
export const useBackToTop = ({
  getRoot,
  includeDocumentScroll = false,
  resetKey = '',
}: UseBackToTopOptions) => {
  const [scroll, setScroll] = useState<BackToTopScroll>({
    key: '',
    scrolled: false,
  });
  /**
   * 最后触发滚动的那一个容器：点按钮就把它收回顶部。
   * 同时留一份到 state——换篇 / 换块时正文节点会重挂，旧节点从文档里摘掉后
   * `isConnected` 为假，下一次渲染就能把按钮收回去，不必等一次新的滚动事件。
   */
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  /** 作用域根：懒查一次，整块重挂后按 `isConnected` 重找 */
  const rootRef = useRef<HTMLElement | null>(null);
  /** 取根的写法每轮渲染都是新函数，监听只建一次，走 ref 读最新的那个 */
  const getRootRef = useRef(getRoot);

  useEffect(() => {
    getRootRef.current = getRoot;
  }, [getRoot]);

  // 换了一份记录后，这份位置跟当前这份对不上，按钮自然回到隐藏，不必再开一个 effect 去清状态
  const visible =
    scroller !== null &&
    scroller.isConnected &&
    scroll.key === resetKey &&
    scroll.scrolled;

  useEffect(() => {
    let frame = 0;

    // 换页后旧容器已经不在，别拿它当「当前那一个」
    scrollerRef.current = null;

    const resolveScroller = (target: EventTarget | null): HTMLElement | null => {
      // 文档自己滚动时事件对象是 document，真正的滚动容器是根元素
      if (target === document) {
        return includeDocumentScroll
          ? (document.scrollingElement as HTMLElement | null)
          : null;
      }

      return target instanceof HTMLElement ? target : null;
    };

    const inScope = (scroller: HTMLElement): boolean => {
      if (includeDocumentScroll && scroller === document.scrollingElement) {
        return true;
      }

      if (rootRef.current === null || !rootRef.current.isConnected) {
        rootRef.current = getRootRef.current();
      }

      return rootRef.current !== null && rootRef.current.contains(scroller);
    };

    /**
     * 只认纵向能滚的容器：正文里的代码块（`overflow-x`）、header 的操作组（横向滚动）
     * 也会发 `scroll`，它们的 `scrollTop` 永远是 0，跟进来只会把正在跟的正文档位挤掉。
     */
    const scrollsVertically = (scroller: HTMLElement): boolean =>
      scroller.scrollHeight > scroller.clientHeight + 1;

    // 滚动事件按帧连发：一帧只量一次，结果没变就原样返回那份状态，不触发重渲染
    const settle = () => {
      frame = 0;

      const scrolled = (scrollerRef.current?.scrollTop ?? 0) > SCROLLED_DISTANCE;

      setScroll((current) =>
        current.key === resetKey && current.scrolled === scrolled
          ? current
          : { key: resetKey, scrolled },
      );
    };

    const handleScroll = (event: Event) => {
      const scroller = resolveScroller(event.target);

      if (scroller === null || !scrollsVertically(scroller) || !inScope(scroller)) {
        return;
      }

      scrollerRef.current = scroller;
      setScroller((current) => (current === scroller ? current : scroller));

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
  }, [includeDocumentScroll, resetKey]);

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
