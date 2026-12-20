/**
 * 公考笔记页的正文缓存：命中就是这一篇的正文，打开时**不再补请求**。
 *
 * 实例由公共 `createContentCache` 建，容量与有效期读本页常量；公考页只读，
 * 没有保存 / 删除要回写，新鲜度只靠 TTL 与弹窗 header 的刷新按钮兜住。
 */

import { createContentCache } from '@/utils/content-cache';

import { NOTE_CACHE_LIMIT, NOTE_CACHE_TTL_MS } from '../constants';

/** 这一页独用的正文表：键是笔记名 */
const cache = createContentCache<string>({
  limit: NOTE_CACHE_LIMIT,
  ttlMs: NOTE_CACHE_TTL_MS,
});

/** 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
export const readNoteCache = (name: string): string | undefined =>
  cache.read(name);

/** 记下某一篇的最新正文：打开 / 刷新之后都调这里 */
export const writeNoteCache = (name: string, content: string): void => {
  cache.write(name, content);
};
