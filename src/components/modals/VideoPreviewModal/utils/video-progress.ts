/**
 * 视频续播位置的本地记忆：关窗 / 收进程序坞 / 刷新页面后再打开同一条，从上次离开的位置继续。
 *
 * 存在 localStorage 的 `app:video-progress` 里，不写进程序坞快照——快照只描述「开了哪些窗」。
 * 一天没再更新过进度就自动作废删掉，删掉的文件不会一直留一条记录。
 * 键是条目 id（文件页与程序坞条目都按路径给），所以页面窗与恢复窗共用同一份进度。
 * 过期与容量淘汰见 `@/utils/stored-table`。
 */

import {
  RESUME_MIN_SECONDS,
  RESUME_TAIL_SECONDS,
} from '@/components/file-preview/FreeVideo/constants';
import type { FreeVideoResume } from '@/components/file-preview/FreeVideo/types';
import { createStoredTable } from '@/utils/stored-table';

/** 续播进度在 localStorage 里的键：应用级（条目 id 已是完整路径，跨页面共用一份） */
const VIDEO_PROGRESS_STORAGE_KEY = 'app:video-progress';

/** 最多同时记这么多条：一次不会同时开更多，超了先丢最久没更新的那条 */
const MAX_ENTRIES = 64;

/** 记下多久之后不再认：一天没再看过的进度没有续播价值，也免得删掉的文件一直留一条记录 */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

type StoredProgress = FreeVideoResume & {
  /** 最后一次写入的时刻（毫秒）：过期判定与「最久没碰」淘汰都看它 */
  savedAt: number;
};

const isStoredProgress = (value: unknown): value is StoredProgress => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const entry = value as Partial<StoredProgress>;

  return (
    typeof entry.time === 'number' &&
    Number.isFinite(entry.time) &&
    typeof entry.duration === 'number' &&
    Number.isFinite(entry.duration) &&
    typeof entry.savedAt === 'number' &&
    Number.isFinite(entry.savedAt)
  );
};

/** 进程内只造这一张表；每次读写都回存储里取最新值 */
const progressTable = createStoredTable<StoredProgress>({
  isValid: isStoredProgress,
  maxAgeMs: MAX_AGE_MS,
  maxEntries: MAX_ENTRIES,
  storageKey: VIDEO_PROGRESS_STORAGE_KEY,
});

/**
 * 读某一条的续播点；没记过、已过期都返回 `undefined`。
 *
 * 过期项在读的时候顺手从存储里删掉，不需要额外的清理时机。
 */
export const readVideoProgress = (id: string): FreeVideoResume | undefined => {
  const stored = progressTable.read(id);

  return stored === undefined
    ? undefined
    : { duration: stored.duration, time: stored.time };
};

/**
 * 记下进度：`timeupdate` 与续播跳转都会调这里。
 *
 * 落在片头几秒内或结尾几秒内时不是「记下来」而是「删掉」——重开从头播；两档阈值与
 * 播放器的续播判定同一组常量，不在这里另写一份数字。
 * 时长不可用（流式 / 元数据没解出）时同样不记，避免存一条没法核对的进度。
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
    progressTable.delete(id);

    return;
  }

  progressTable.write(id, { duration, savedAt: Date.now(), time });
};
