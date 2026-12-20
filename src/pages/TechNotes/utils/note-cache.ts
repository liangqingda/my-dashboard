/**
 * 笔记正文的会话级缓存：同一页里反复打开同一篇，不再重取、不再闪骨架。
 *
 * 命中就是这一篇的正文，打开时**不再补后台请求**；只放**本进程内存**，不写 localStorage、
 * 不进程序坞快照，刷新页面即丢。内容的新鲜度由三条兜住：写入后 10 分钟过期、
 * 离开页面整份清空、弹窗 header 的刷新按钮随时手动重取。
 */

import type { TechRecord } from '@/utils/tech-notes';

import { NOTE_CACHE_LIMIT, NOTE_CACHE_TTL_MS } from '../constants';

type CachedNote = {
  /** 取到的那一份正文：命中后直接上屏 */
  content: string;
  /** 对应的列表摘要：重开时补标题与分类归属 */
  summary: TechRecord;
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

/** 进程内的正文表：`Map` 的插入顺序就是最近一次写入顺序，淘汰取队首即可 */
const noteByPath = new Map<string, CachedNote>();

/**
 * 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数）。
 *
 * 过期项只在这里判、不当场删：读发生在打开动作里，删数据留给写入时做。
 */
export const readNoteCache = (name: string): CachedNote | undefined => {
  const stored = noteByPath.get(name);

  if (stored === undefined) {
    return undefined;
  }

  if (Date.now() - stored.savedAt > NOTE_CACHE_TTL_MS) {
    return undefined;
  }

  return stored;
};

/**
 * 记下某一篇的最新正文：打开 / 刷新之后都调这里。
 *
 * 重新插入键让这一篇回到队尾，超上限时丢队首（最久没碰的那篇）。
 */
export const writeNoteCache = (summary: TechRecord, content: string): void => {
  noteByPath.delete(summary.note);
  noteByPath.set(summary.note, { content, summary, savedAt: Date.now() });

  while (noteByPath.size > NOTE_CACHE_LIMIT) {
    const oldest = noteByPath.keys().next();

    if (oldest.done === true) {
      return;
    }

    noteByPath.delete(oldest.value);
  }
};

/** 整份清空：技术笔记页卸载时调（切页 / 刷新都等于没缓存过） */
export const clearNoteCache = (): void => {
  noteByPath.clear();
};
