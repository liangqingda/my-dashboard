/**
 * Markdown 阅读位置的本地记忆：关窗 / 收进程序坞 / 刷新页面后再打开同一篇，回到上次读到的地方。
 *
 * 存在 localStorage 的 `app:markdown-scroll` 里（应用级一个键：位置键自己带页面标识，
 * 跨页面共用一份），不写进程序坞快照——快照只描述「开了哪些窗」。
 * 一天没再更新过就自动作废删掉，很久以前读过的那点位置不会一直挂着。
 * 键是预览内容的稳定身份（弹窗交给程序坞描述符的那条 id），所以页面窗与恢复窗共用
 * 同一份位置；换篇就是换一个键，各篇互不影响。过期与容量淘汰见 `@/utils/stored-table`。
 */

import { createStoredTable } from '@/utils/stored-table';

import {
  SCROLL_MEMORY_MAX_AGE_MS,
  SCROLL_MEMORY_MAX_ENTRIES,
  SCROLL_MEMORY_MIN_TOP,
} from '../constants';

/** 阅读位置在 localStorage 里的键：应用级（一篇只占一个数字，键里已带页面标识） */
const SCROLL_MEMORY_STORAGE_KEY = 'app:markdown-scroll';

type StoredScroll = {
  /** 正文容器的 `scrollTop`（像素） */
  scrollTop: number;
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

const isStoredScroll = (value: unknown): value is StoredScroll => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const entry = value as Partial<StoredScroll>;

  return (
    typeof entry.scrollTop === 'number' &&
    Number.isFinite(entry.scrollTop) &&
    typeof entry.savedAt === 'number' &&
    Number.isFinite(entry.savedAt)
  );
};

/** 进程内只造这一张表；每次读写都回存储里取最新值 */
const scrollTable = createStoredTable<StoredScroll>({
  isValid: isStoredScroll,
  maxAgeMs: SCROLL_MEMORY_MAX_AGE_MS,
  maxEntries: SCROLL_MEMORY_MAX_ENTRIES,
  storageKey: SCROLL_MEMORY_STORAGE_KEY,
});

/**
 * 读某一篇的阅读位置；没记过、已过期都返回 `undefined`（调用方按顶部处理）。
 *
 * 过期项在读的时候顺手从存储里删掉，不需要额外的清理时机。
 */
export const readScrollProgress = (key: string): number | undefined =>
  scrollTable.read(key)?.scrollTop;

/**
 * 记下某一篇的阅读位置：**只在关窗 / 收坞 / 换篇时调一次**（滚动过程由调用方留在内存里），
 * 不跟着滚动事件逐帧写：同步写 + 序列化整张表，是白白开销。
 *
 * 落在顶部附近时不是「记下来」而是「删掉」——重开从顶部开始，
 * 阈值与恢复时的判断同一组常量，不在这里另写一份数字。
 */
export const writeScrollProgress = (key: string, scrollTop: number): void => {
  if (!Number.isFinite(scrollTop) || scrollTop < SCROLL_MEMORY_MIN_TOP) {
    scrollTable.delete(key);

    return;
  }

  scrollTable.write(key, { savedAt: Date.now(), scrollTop });
};
