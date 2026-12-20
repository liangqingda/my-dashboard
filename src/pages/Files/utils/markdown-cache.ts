/**
 * 文件页 Markdown 预览的正文缓存：命中就是这一篇的正文，打开时**不再补请求**。
 *
 * 实例由公共 `createContentCache` 建，键是文件的绝对路径；文件页只读，
 * 删除时由页面摘掉那一项，新鲜度只靠 TTL 与弹窗 header 的刷新按钮兜住。
 */

import { createContentCache } from '@/utils/content-cache';

/** 这一页独用的正文表：键是文件路径 */
const cache = createContentCache<string>({
  limit: 20,
  ttlMs: 10 * 60 * 1000,
});

/** 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
export const readMarkdownCache = (path: string): string | undefined =>
  cache.read(path);

/** 记下某一篇的最新正文：取完 / 刷新之后都调这里 */
export const writeMarkdownCache = (path: string, text: string): void => {
  cache.write(path, text);
};

/** 摘掉某一篇：文件删掉之后这一篇不该再被「命中」出来 */
export const dropMarkdownCache = (path: string): void => {
  cache.drop(path);
};
