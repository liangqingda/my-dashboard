/**
 * 恢复窗口的渲染器注册表。
 *
 * 条目里只留可序列化的 kind + 快照；真正的组件按 kind 动态 import，
 * 好处是刷新后不依赖原页面、也不会把阅读窗口的代码塞进首屏包。
 *
 * 载入过的渲染器留在这张表里：坞里已有这类条目时提前预取，点开那一刻只剩挂载，
 * 不必再等模块下载与求值——慢网络下那段等待就是「点了没反应」。
 */

import type { ComponentType } from 'react';

import type { DockWindowKind, DockWindowProps } from '../types';

type DockWindowModule = {
  default: ComponentType<DockWindowProps>;
};

const DOCK_WINDOW_LOADERS: Record<
  DockWindowKind,
  () => Promise<DockWindowModule>
> = {
  'markdown-preview': () => import('./MarkdownWindow'),
  'record-detail': () => import('./RecordWindow'),
  'image-preview': () => import('./ImageWindow'),
  'video-preview': () => import('./VideoWindow'),
  'cli-commands': () => import('./CliCommandsWindow'),
  'markdown-section': () => import('./MarkdownSectionWindow'),
};

/** 载入中的渲染器：同一种窗只 import 一次，恢复时直接拿到已就绪的组件 */
const LOADED_WINDOWS = new Map<
  DockWindowKind,
  Promise<ComponentType<DockWindowProps>>
>();

/** 按窗口种类取渲染器 */
export const loadDockWindow = (
  kind: DockWindowKind,
): Promise<ComponentType<DockWindowProps>> => {
  const cached = LOADED_WINDOWS.get(kind);

  if (cached !== undefined) {
    return cached;
  }

  const loading = DOCK_WINDOW_LOADERS[kind]().then((module) => module.default);

  LOADED_WINDOWS.set(kind, loading);

  return loading;
};

/**
 * 预取这些种类的渲染器：坞里已有对应条目（或刚要收进坞）时先把它拉下来，
 * 让下载与求值发生在点击之前。预取失败不抛错，恢复时照常再取一次。
 */
export const prefetchDockWindows = (kinds: readonly DockWindowKind[]): void => {
  for (const kind of new Set(kinds)) {
    void loadDockWindow(kind).catch(() => {
      // 预取只是省时间：真正恢复时 `loadDockWindow` 会重新发起
      LOADED_WINDOWS.delete(kind);
    });
  }
};
