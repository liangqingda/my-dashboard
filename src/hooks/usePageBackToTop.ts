/**
 * 页面内容区的「回到顶部」：作用域是页面内容根（`BasicLayout` 给内容容器打的
 * `data-page-scroll-root`），只认这一块里的滚动——弹窗、程序坞窗口都经 portal 挂在文档级，
 * 滚它们不该把页面右下角的按钮叫出来。判定与收回动作都在 `useBackToTop`。
 *
 * 换页后这份记录自动失效（`resetKey` 取路由），按钮回到隐藏。
 */

import { useLocation } from 'react-router';

import { useBackToTop } from '@/hooks/useBackToTop';

/** 页面内容根的选择器，由 `BasicLayout` 的内容容器提供 */
const PAGE_SCROLL_ROOT_SELECTOR = '[data-page-scroll-root]';

export const usePageBackToTop = () => {
  const { pathname } = useLocation();

  return useBackToTop({
    getRoot: () =>
      document.querySelector<HTMLElement>(PAGE_SCROLL_ROOT_SELECTOR),
    includeDocumentScroll: true,
    resetKey: pathname,
  });
};
