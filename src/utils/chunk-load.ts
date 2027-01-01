/**
 * 懒加载 chunk 的失效兜底。
 *
 * 站点由 独立 Express 服务 托管构建产物：每次构建按内容重算文件名，`index.html` 换一批新名单，
 * 而已经打开的标签页手里还是上一份名单——切页 / 开置物架窗口时请求的那个 chunk 已经不在
 * 磁盘上。浏览器报 `Failed to fetch dynamically imported module`，`React.lazy` 的 promise
 * 直接 reject，没有兜底就是整页白屏。
 *
 * 这里只做「判定 + 提示 + 整页重载一次」：文件名本身已经不存在，重试同一个 URL 没有意义，
 * 唯一的出路是拿一份新 `index.html`。重载前先把「正在刷新」的提示翻给 `StaleChunkNotice`
 * 并留一小段时间让它落到屏幕上——直接 reload 的话用户看到的是页面闪一下，看不出为什么。
 * 同一版只自动重载一次，第二次失败原样抛给 `AppErrorBoundary` 显示兜底页，避免坏产物把页面
 * 刷成无限循环。
 */

import { getErrorMessage } from '@/utils/error';

/** chunk 加载失败在各浏览器 / 打包器里的报错文案（Chromium / Firefox / Safari 各一套） */
const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Loading chunk [\w-]+ failed/i,
  /ChunkLoadError/i,
];

/** 自动重载的去重键：一版构建只重载一次，换一版构建键自然就不同 */
const RELOAD_MARKER = `app:chunk-reload:${__BUILD_ID__}`;

/**
 * 提示落到屏幕上之后才整页重载：留这一小段，用户至少知道「是页面更新了」，
 * 而不是看着页面闪一下就没了。
 */
export const STALE_CHUNK_RELOAD_DELAY_MS = 1000;

/** 是否正有一次「产物过期」的整页重载在路上；`StaleChunkNotice` 靠它决定要不要出提示 */
let staleChunkPending = false;

/** 看这个状态的订阅者（提示组件挂载 / 卸载时进出） */
const staleChunkListeners = new Set<() => void>();

/**
 * 订阅「正在为过期产物重载」。函数本身是模块级常量，可以直接交给 `useSyncExternalStore`。
 */
export const subscribeStaleChunk = (listener: () => void): (() => void) => {
  staleChunkListeners.add(listener);

  return () => {
    staleChunkListeners.delete(listener);
  };
};

/** 读当前状态，作 `useSyncExternalStore` 的快照函数 */
export const isStaleChunkPending = (): boolean => staleChunkPending;

/** 翻起提示：一次页面加载里最多翻一次，重载后整棵树重来 */
const markStaleChunkPending = (): void => {
  if (staleChunkPending) {
    return;
  }

  staleChunkPending = true;

  for (const listener of staleChunkListeners) {
    listener();
  }
};

/** 整页重载，拿最新一版构建：chunk 失效兜底与「有新版本」提示共用这一个动作 */
export const reloadPage = (): void => {
  window.location.reload();
};

/**
 * 报错是不是「模块文件已经不在了」这一类。
 *
 * 只认加载失败：语法错、被引入模块自身的运行时报错同样会从 import 传出来，
 * 那些重载多少次都一样，必须原样交给上层。
 */
export const isChunkLoadError = (error: unknown): boolean => {
  const message = getErrorMessage(error, '');

  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
};

/**
 * 记录一次自动重载、翻起提示，返回是否真的发起了重载。
 *
 * 存储不可用（隐私模式 / 禁用存储）时不重载：拿不到去重标记就无从判断自己会不会循环，
 * 宁可停在兜底页让人手动刷。
 */
const reloadOnceForStaleChunk = (): boolean => {
  try {
    if (sessionStorage.getItem(RELOAD_MARKER) !== null) {
      return false;
    }

    sessionStorage.setItem(RELOAD_MARKER, String(Date.now()));
  } catch {
    return false;
  }

  markStaleChunkPending();
  window.setTimeout(reloadPage, STALE_CHUNK_RELOAD_DELAY_MS);

  return true;
};

/** 懒加载的选项 */
export type ChunkLoadOptions = {
  /**
   * 加载失败时是否整页重载。
   * 后台预取（此刻还没人等着这份代码）传 `false`：预取失败不该把用户正在看的页面刷掉。
   */
  reloadOnFailure?: boolean;
};

/**
 * 包一层「chunk 失效就先提示、再整页重载一次」的加载器，供 `React.lazy` 与置物架窗口注册表共用。
 *
 * @param load 真正发起动态 import 的函数
 * @param options 见 `ChunkLoadOptions`
 * @returns 模块本身；重载已发起时返回一个永不 settle 的 promise，让 Suspense 占位撑到页面离开
 */
export const loadChunk = async <T>(
  load: () => Promise<T>,
  options: ChunkLoadOptions = {},
): Promise<T> => {
  try {
    return await load();
  } catch (error) {
    if (options.reloadOnFailure === false || !isChunkLoadError(error)) {
      throw error;
    }

    if (!reloadOnceForStaleChunk()) {
      throw error;
    }

    return new Promise<T>(() => {
      // 整页重载已经在路上：不 settle，避免错误页先闪一下再被刷掉
    });
  }
};
