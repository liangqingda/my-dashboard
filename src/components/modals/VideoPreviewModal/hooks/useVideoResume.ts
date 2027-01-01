/**
 * 视频续播位置的读与存：只走 `utils/video-progress`（localStorage，一天没更新即失效）。
 * 组件把 `resume` / `reportProgress` 交给 `FreeVideo`——播放器不碰存储，存哪儿、留多久都在这套口径里。
 *
 * **写入只在关窗时发生**：播放中 `timeupdate` 每秒报好几遍，这里只把最后一次回报留在内存
 * （`saveProgress` 时才写存储），避免逐帧写 localStorage。
 *
 * 全站设置里关掉「续播」、或作用范围限置物架而当前是页面弹窗时一起收掉
 * （不读续播点、也不落盘）：关掉就是「每次都从头播」，留着旧进度下次打开又接上，等于没关。
 */

import { useCallback, useRef } from 'react';

import type { FreeVideoResume } from '@/components/file-preview/FreeVideo/types';
import { useSettings } from '@/settings/hooks/useSettings';

import { readVideoProgress, writeVideoProgress } from '../utils/video-progress';

/** 最近一次回报：只留在内存，关窗时才落盘 */
type LatestProgress = {
  /** 回报时那条视频的 id：翻过篇也不会记到别人名下 */
  itemId: string;
  seconds: number;
  duration: number;
};

type UseVideoResumeOptions = {
  /** 当前弹窗是不是置物架恢复窗：作用范围限置物架时，页面弹窗不续播也不落盘 */
  shelfWindow: boolean;
};

type UseVideoResumeResult = {
  /** 交给 `FreeVideo` 的续播点：没记过 / 已过期时为 `undefined` */
  resume: FreeVideoResume | undefined;
  /** 交给 `FreeVideo` 的进度回报：只更新内存里的快照，不写存储 */
  reportProgress: (seconds: number, duration: number) => void;
  /** 关窗 / 收架 / 卸载时调一次：把内存里那个快照写进存储 */
  saveProgress: () => void;
};

/** 按条目 id 读续播点；`itemId` 为空（还没选中条目）时不读也不存 */
export const useVideoResume = (
  itemId: string | null,
  { shelfWindow }: UseVideoResumeOptions,
): UseVideoResumeResult => {
  const { resumePlayback, resumeScope } = useSettings().settings;
  const resumeEnabled = resumePlayback && (resumeScope === 'all' || shelfWindow);
  const resume =
    itemId === null || !resumeEnabled ? undefined : readVideoProgress(itemId);
  const latestRef = useRef<LatestProgress | null>(null);

  const reportProgress = useCallback(
    (seconds: number, duration: number) => {
      if (itemId === null) {
        return;
      }

      latestRef.current = { duration, itemId, seconds };
    },
    [itemId],
  );

  const saveProgress = useCallback(() => {
    const latest = latestRef.current;

    // 关窗时设置已经关掉续播（或作用范围不含这一窗）：这份快照不留，下次打开就是从头播
    if (latest === null || !resumeEnabled) {
      return;
    }

    writeVideoProgress(latest.itemId, latest.seconds, latest.duration);
    latestRef.current = null;
  }, [resumeEnabled]);

  return { reportProgress, resume, saveProgress };
};
