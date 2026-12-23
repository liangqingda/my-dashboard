/**
 * 三个技术记录页共用的正文缓存：命中就是这一篇的正文，打开时**不再补请求**。
 *
 * 实例由公共 `createContentCache` 建，容量与有效期读本页常量；新鲜度只靠 TTL、
 * 弹窗 header 的刷新按钮与归档后的回写兜住（页面不再在卸载时清空，切页回来重开也直接命中）。
 */

import { createContentCache } from '@/utils/content-cache';
import type { TechRecord } from '@/utils/tech-notes';

import { NOTE_CACHE_LIMIT, NOTE_CACHE_TTL_MS } from '../constants';

/** 缓存的一项：正文 + 取它时的列表摘要（重开时补标题与分类归属） */
export type CachedTechNote = {
  /** 取到的那一份正文：命中后直接上屏 */
  content: string;
  /** 对应的列表摘要 */
  summary: TechRecord;
};

/** 这一页独用的正文表 */
const cache = createContentCache<CachedTechNote>({
  limit: NOTE_CACHE_LIMIT,
  ttlMs: NOTE_CACHE_TTL_MS,
});

/** 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
export const readNoteCache = (name: string): CachedTechNote | undefined =>
  cache.read(name);

/** 记下某一篇的最新正文：打开 / 刷新 / 归档之后都调这里 */
export const writeNoteCache = (
  summary: TechRecord,
  content: string,
): void => {
  cache.write(summary.note, { content, summary });
};
