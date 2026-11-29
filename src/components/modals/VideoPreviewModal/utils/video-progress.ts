/**
 * 视频续播位置的会话记忆：关窗 / 收进程序坞后再打开同一条，从上次离开的位置继续。
 *
 * 只放在**本进程内存**里，不写 localStorage、不进程序坞快照：
 * 刷新页面、重开应用都等于没记过，下一次打开从 0 开始——这是「刷新后不保留」的口径。
 * 键是条目 id（文件页与程序坞条目都按路径给），所以页面窗与恢复窗共用同一份进度。
 */

import {
  RESUME_MIN_SECONDS,
  RESUME_TAIL_SECONDS,
} from '@/components/file-preview/FreeVideo/constants';
import type { FreeVideoResume } from '@/components/file-preview/FreeVideo/types';

/** 最多同时记这么多条：一次不会同时开更多，超了先丢最久没碰的那条（只在内存里） */
const MAX_ENTRIES = 64;

/** 记下多久之后不再认：隔了半天的进度没有续播价值，也免得删掉的文件一直留一条记录 */
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

type StoredProgress = FreeVideoResume & {
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

/** 进程内的进度表：`Map` 的插入顺序就是最近一次写入顺序，淘汰取队首即可 */
const progressById = new Map<string, StoredProgress>();

/**
 * 读某一条的续播点；没记过、已过期都返回 `undefined`。
 *
 * 过期项只在这里判、不当场删：读发生在渲染期，删数据留给写入时做。
 */
export const readVideoProgress = (id: string): FreeVideoResume | undefined => {
  const stored = progressById.get(id);

  if (stored === undefined) {
    return undefined;
  }

  if (Date.now() - stored.savedAt > MAX_AGE_MS) {
    return undefined;
  }

  return { duration: stored.duration, time: stored.time };
};

/**
 * 记下进度：`timeupdate` 与续播跳转都会调这里。
 *
 * 落在片头几秒内或结尾几秒内时不是「记下来」而是「删掉」——重开从头播；两档阈值与
 * 播放器的续播判定同一组常量，不在这里另写一份数字。
 * 时长不可用（流式 / 元数据没解出）时同样不记，避免存一条没法核对的进度。
 * 重新插入键让这条回到队尾，超上限时丢队首（最久没碰的那条）。
 */
export const writeVideoProgress = (
  id: string,
  time: number,
  duration: number,
): void => {
  if (!Number.isFinite(time) || !Number.isFinite(duration) || duration <= 0) {
    return;
  }

  if (time < RESUME_MIN_SECONDS || time > duration - RESUME_TAIL_SECONDS) {
    progressById.delete(id);

    return;
  }

  progressById.delete(id);
  progressById.set(id, { duration, savedAt: Date.now(), time });

  while (progressById.size > MAX_ENTRIES) {
    const oldest = progressById.keys().next();

    if (oldest.done === true) {
      return;
    }

    progressById.delete(oldest.value);
  }
};
