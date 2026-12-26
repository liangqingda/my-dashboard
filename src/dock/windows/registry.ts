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

import { loadChunk } from '@/utils/chunk-load';
import type { ChunkLoadOptions } from '@/utils/chunk-load';

import type { DockWindowKind, DockWindowProps } from '../types';

type DockWindowModule = {
  default: ComponentType<DockWindowProps>;
};

/**
 * 收坞时保留实例（不卸载）的窗口种类：收起后媒体元素还活着，再点图标接着播，
 * 不再重新读盘与解码（见 `src/dock/README.md` 的「收坞不卸载」）。
 *
 * 只登记真能受益、且实例代价可控的种类——一个隐藏的 `<video>` 只占一路解码，
 * 文本类窗本来就不靠重新取数，登记进来只会多留一份 DOM。
 */
const PARK_ON_MINIMIZE_KINDS = new Set<DockWindowKind>(['video-preview']);

/** 这一类窗收坞时是否保留实例 */
export const keepsInstanceWhenParked = (kind: DockWindowKind): boolean =>
  PARK_ON_MINIMIZE_KINDS.has(kind);

/**
 * 窗内翻到别的内容后点回自己那颗图标时，可以**不重建窗口体**、由窗自己把内容装回快照的种类。
 *
 * 视频靠它保住自己那条的解码器：重建窗口体就是新挂一支 `<video>`，文件得从头再读一遍
 * （真机上就是那句「正在读取视频…」）。别的种类没有这个代价，重建最省事，不进这张表。
 */
const RESET_IN_PLACE_KINDS = new Set<DockWindowKind>(['video-preview']);

/** 这一类窗重装自己的内容时，是否就地复位（不重挂窗口体） */
export const resetsContentInPlace = (kind: DockWindowKind): boolean =>
  RESET_IN_PLACE_KINDS.has(kind);

/**
 * 用**浏览器 Fullscreen API** 整屏的种类（图片 / 视频预览，见 `useBrowserFullscreen`）。
 *
 * 坞内换窗时据此决定整屏会话的去向：目标也是这一类就把会话交给新窗（切过去仍全屏）；
 * 换成阅读类窗（全屏是框体铺满视口、不是页面级会话）则先退回普通尺寸，别把整屏留在页面上。
 */
const BROWSER_FULLSCREEN_KINDS = new Set<DockWindowKind>([
  'image-preview',
  'video-preview',
]);

/** 这一类窗是否用浏览器整屏 */
export const usesBrowserFullscreen = (kind: DockWindowKind): boolean =>
  BROWSER_FULLSCREEN_KINDS.has(kind);

/**
 * 打开即全屏（全站设置）能作用到的种类：图片 / 视频整屏、Markdown 框体铺满。
 * 子区块预览与记录详情没有对应的全站开关，恢复窗仍从普通尺寸开始。
 */
const DEFAULT_FULLSCREEN_KINDS = new Set<DockWindowKind>([
  ...BROWSER_FULLSCREEN_KINDS,
  'markdown-preview',
]);

/** 按条目种类取对应的「打开即全屏」开关值；不在表里的种类一律普通尺寸 */
export const defaultFullscreenSetting = (
  kind: DockWindowKind,
  settings: {
    markdownFullscreen: boolean;
    imageFullscreen: boolean;
    videoFullscreen: boolean;
  },
): boolean => {
  if (!DEFAULT_FULLSCREEN_KINDS.has(kind)) {
    return false;
  }

  if (kind === 'markdown-preview') {
    return settings.markdownFullscreen;
  }

  if (kind === 'image-preview') {
    return settings.imageFullscreen;
  }

  return settings.videoFullscreen;
};

/**
 * 有「铺满」形态的种类：浏览器整屏之外，阅读类窗把框体铺满视口（CSS 全屏）。
 * 坞内换内容时，当前这一扇正铺满就把会话带过去；换成这一类以外的窗（如快捷命令）才退回普通尺寸。
 */
const WINDOW_FULLSCREEN_KINDS = new Set<DockWindowKind>([
  ...BROWSER_FULLSCREEN_KINDS,
  'markdown-preview',
  'markdown-section',
  'record-detail',
]);

/** 这一类窗有没有铺满形态（CSS 铺满或浏览器整屏） */
export const supportsWindowFullscreen = (kind: DockWindowKind): boolean =>
  WINDOW_FULLSCREEN_KINDS.has(kind);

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
  options?: ChunkLoadOptions,
): Promise<ComponentType<DockWindowProps>> => {
  const cached = LOADED_WINDOWS.get(kind);

  if (cached !== undefined) {
    return cached;
  }

  /*
   * 走 `loadChunk`：构建换版后渲染器文件同样会失效，取不到时先整页重载一次。
   * `options` 只对第一次发起生效——预取与点开共用同一个 promise，谁先来按谁的来。
   */
  const loading = loadChunk(() => DOCK_WINDOW_LOADERS[kind](), options).then(
    (module) => module.default,
  );

  LOADED_WINDOWS.set(kind, loading);

  return loading;
};

/**
 * 预取这些种类的渲染器：坞里已有对应条目（或刚要收进坞）时先把它拉下来，
 * 让下载与求值发生在点击之前。预取失败不抛错，恢复时照常再取一次。
 *
 * 预取**不触发整页重载**（`reloadOnFailure: false`）：此刻没人等着这份代码，
 * 后台悄悄失败比把用户正在看的页面刷掉强得多。
 */
export const prefetchDockWindows = (kinds: readonly DockWindowKind[]): void => {
  for (const kind of new Set(kinds)) {
    void loadDockWindow(kind, { reloadOnFailure: false }).catch(() => {
      // 预取只是省时间：真正恢复时 `loadDockWindow` 会重新发起
      LOADED_WINDOWS.delete(kind);
    });
  }
};
