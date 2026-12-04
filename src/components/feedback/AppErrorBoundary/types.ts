import type { ReactNode } from 'react';

/**
 * 错误兜底页的可定制文案。
 * 不给就用「页面没能加载出来」那一套：路由名、页面名都不该写进兜底页，那会随页面改名漂移。
 */
export type AppErrorBoundaryProps = {
  /** 正常渲染的内容 */
  children: ReactNode;
  /** 兜底页标题 */
  title?: string;
  /** 兜底页的一句说明 */
  description?: string;
};

/** 捕获到的错误；`null` 表示没出错，正常渲染 children */
export type AppErrorBoundaryState = {
  /** 被捕获的错误对象，原样展示给用户复制 */
  error: unknown;
};
