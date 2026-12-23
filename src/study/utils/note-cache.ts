/**
 * 技术笔记和语法讲解的正文缓存：命中就是这一篇的正文，打开时**不再补请求**。
 *
 * 实例由公共 `createContentCache` 建，容量与有效期读本页常量；学习笔记只读，
 * 没有保存 / 删除要回写，新鲜度只靠 TTL 与弹窗 header 的刷新按钮兜住。
 */

import { createContentCache } from '@/utils/content-cache';

import { NOTE_CACHE_LIMIT, NOTE_CACHE_TTL_MS } from '../constants';

/** 缓存键包含 `study/` 或 `grammar/` 前缀，同名专题互不覆盖 */
const cache = createContentCache<string>({
  limit: NOTE_CACHE_LIMIT,
  ttlMs: NOTE_CACHE_TTL_MS,
});

/** 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
export const readStudyCache = (path: string): string | undefined =>
  cache.read(path);

/** 记下某一篇的最新正文：取完之后都调这里 */
export const writeStudyCache = (path: string, markdown: string): void => {
  cache.write(path, markdown);
};
