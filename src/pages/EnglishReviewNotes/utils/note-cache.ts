/**
 * 英语笔记页的正文缓存：命中就是这一篇的正文，打开时**不再补请求**。
 *
 * 实例由公共 `createContentCache` 建，容量与有效期读本页常量。保存 / 刷新 / 删除由
 * 调用方回写或摘除；页面不再在卸载时清空（切页回来重开也直接命中），
 * 新鲜度只靠 TTL 与手动刷新兜住。
 */

import { createContentCache } from '@/utils/content-cache';

import { NOTE_CACHE_MAX_AGE_MS, NOTE_CACHE_MAX_ENTRIES } from '../constants';
import type { NoteBody } from '../types';

/** 这一页独用的正文表：键是笔记名 */
const cache = createContentCache<NoteBody>({
  limit: NOTE_CACHE_MAX_ENTRIES,
  ttlMs: NOTE_CACHE_MAX_AGE_MS,
});

/** 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
export const readNoteCache = (name: string): NoteBody | undefined =>
  cache.read(name);

/** 记下某一篇的最新正文：打开 / 刷新 / 保存之后都调这里 */
export const writeNoteCache = (body: NoteBody): void => {
  cache.write(body.name, body);
};

/** 摘掉某一篇：删除成功后这一篇不该再能被「命中」出来 */
export const dropNoteCache = (name: string): void => {
  cache.drop(name);
};
