/**
 * 各笔记仓库「列表索引」的进程内缓存：给程序坞里的 md 窗用。
 *
 * 坞窗在页面已经切走时，要靠索引把快照里那一篇（按标题 / 路径）找回记录；每次开窗都为这一步
 * 重扫一遍仓库没有必要——页面取到索引后按页作用域记下来，开窗时命中就直接定位、不再发请求。
 * 页面自己不走这里：进页面、手动刷新、标题栏刷新都直取最新，并把结果回写这份缓存。
 *
 * 键是各页的存储作用域（`tech-notes` / `tech-study` / `english-review-notes` / `english-grammar` / `gov-job-notes`），
 * 容量与有效期与正文缓存同档：8 份、10 分钟。
 */

import { createContentCache } from './content-cache';

/** 四个仓库各一份索引，容量留一点余量 */
const cache = createContentCache<unknown>({
  limit: 8,
  ttlMs: 10 * 60 * 1000,
});

/** 读某一页的索引缓存；没记过、已过期都返回 `undefined` */
export const readIndexCache = <T>(scope: string): T | undefined =>
  cache.read(scope) as T | undefined;

/** 记下某一页最新的索引：页面取完、刷新之后都调这里 */
export const writeIndexCache = <T>(scope: string, index: T): void => {
  cache.write(scope, index);
};
