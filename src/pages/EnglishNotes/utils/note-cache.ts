/**
 * 笔记正文的会话级缓存：同一页里反复打开同一篇，不再重取、不再闪骨架。
 *
 * 口径与「阅读位置记忆」同一套：只放**本进程内存**，不写 localStorage、不进程序坞快照，
 * 刷新页面即丢；离开英语笔记页时由页面卸载清空（切页回来重新读一次，免得与仓库里
 * 改过的内容对不上）。命中缓存只是先上屏，打开后仍会后台重取一次——
 * 开发态的仓库随时在改，缓存只负责「不再等骨架」，不负责「永远最新」。
 * 保存 / 刷新 / 删除由调用方回写或摘除，缓存不会比文件旧过 `NOTE_CACHE_MAX_AGE_MS`。
 */

import { NOTE_CACHE_MAX_AGE_MS, NOTE_CACHE_MAX_ENTRIES } from '../constants';
import type { NoteBody } from '../types';

type StoredNote = {
  /** 取到的那一份正文 + 摘要：命中后两样一起上屏 */
  body: NoteBody;
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

/** 进程内的正文表：`Map` 的插入顺序就是最近一次写入顺序，淘汰取队首即可 */
const noteByName = new Map<string, StoredNote>();

/**
 * 读某一篇缓存的正文；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数）。
 *
 * 过期项只在这里判、不当场删：读发生在打开动作里，删数据留给写入时做。
 */
export const readNoteCache = (name: string): NoteBody | undefined => {
  const stored = noteByName.get(name);

  if (stored === undefined) {
    return undefined;
  }

  if (Date.now() - stored.savedAt > NOTE_CACHE_MAX_AGE_MS) {
    return undefined;
  }

  return stored.body;
};

/**
 * 记下某一篇的最新正文：打开 / 刷新 / 保存之后都调这里。
 *
 * 重新插入键让这一篇回到队尾，超上限时丢队首（最久没碰的那篇）。
 */
export const writeNoteCache = (body: NoteBody): void => {
  noteByName.delete(body.name);
  noteByName.set(body.name, { body, savedAt: Date.now() });

  while (noteByName.size > NOTE_CACHE_MAX_ENTRIES) {
    const oldest = noteByName.keys().next();

    if (oldest.done === true) {
      return;
    }

    noteByName.delete(oldest.value);
  }
};

/** 摘掉某一篇：删除成功后这一篇不该再能被「命中」出来 */
export const dropNoteCache = (name: string): void => {
  noteByName.delete(name);
};

/** 整份清空：英语笔记页卸载时调（切页 / 刷新都等于没缓存过） */
export const clearNoteCache = (): void => {
  noteByName.clear();
};
