/**
 * Markdown 阅读位置的会话记忆：关窗 / 收进程序坞后再打开同一篇，回到上次读到的地方。
 *
 * 只放在**本进程内存**里，不写 localStorage、不进程序坞快照：
 * 刷新页面、重开应用都等于没记过，下一次打开从顶部开始——与视频续播同一套口径。
 * 键是预览内容的稳定身份（弹窗交给程序坞描述符的那条 id），所以页面窗与恢复窗共用
 * 同一份位置；换篇就是换一个键，各篇互不影响。
 */

import {
  SCROLL_MEMORY_MAX_AGE_MS,
  SCROLL_MEMORY_MAX_ENTRIES,
  SCROLL_MEMORY_MIN_TOP,
} from '../constants';

type StoredScroll = {
  /** 正文容器的 `scrollTop`（像素） */
  scrollTop: number;
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

/** 进程内的位置表：`Map` 的插入顺序就是最近一次写入顺序，淘汰取队首即可 */
const scrollByKey = new Map<string, StoredScroll>();

/**
 * 读某一篇的阅读位置；没记过、已过期都返回 `undefined`（调用方按顶部处理）。
 *
 * 过期项只在这里判、不当场删：读发生在正文挂载期，删数据留给写入时做。
 */
export const readScrollProgress = (key: string): number | undefined => {
  const stored = scrollByKey.get(key);

  if (stored === undefined) {
    return undefined;
  }

  if (Date.now() - stored.savedAt > SCROLL_MEMORY_MAX_AGE_MS) {
    return undefined;
  }

  return stored.scrollTop;
};

/**
 * 记下某一篇的阅读位置：正文滚动时调这里。
 *
 * 落在顶部附近时不是「记下来」而是「删掉」——重开从顶部开始，
 * 阈值与恢复时的判断同一组常量，不在这里另写一份数字。
 * 重新插入键让这一篇回到队尾，超上限时丢队首（最久没碰的那篇）。
 */
export const writeScrollProgress = (key: string, scrollTop: number): void => {
  if (!Number.isFinite(scrollTop) || scrollTop < SCROLL_MEMORY_MIN_TOP) {
    scrollByKey.delete(key);

    return;
  }

  scrollByKey.delete(key);
  scrollByKey.set(key, { savedAt: Date.now(), scrollTop });

  while (scrollByKey.size > SCROLL_MEMORY_MAX_ENTRIES) {
    const oldest = scrollByKey.keys().next();

    if (oldest.done === true) {
      return;
    }

    scrollByKey.delete(oldest.value);
  }
};
