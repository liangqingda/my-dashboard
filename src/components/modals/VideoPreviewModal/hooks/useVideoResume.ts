/**
 * 视频续播位置的读与报：只走会话内存（`utils/video-progress`），刷新页面即丢。
 * 组件把这里返回的两项原样交给 `FreeVideo`——播放器不碰存储，存哪儿、留多久都在这套口径里。
 */

import { useCallback } from 'react';

import type { FreeVideoResume } from '@/components/file-preview/FreeVideo/types';

import { readVideoProgress, writeVideoProgress } from '../utils/video-progress';

type UseVideoResumeResult = {
  /** 交给 `FreeVideo` 的续播点：没记过 / 已过期时为 `undefined` */
  resume: FreeVideoResume | undefined;
  /** 交给 `FreeVideo` 的进度回报：按当前条目 id 写回内存 */
  reportProgress: (seconds: number, duration: number) => void;
};

/** 按条目 id 读续播点；`itemId` 为空（还没选中条目）时不读也不写 */
export const useVideoResume = (itemId: string | null): UseVideoResumeResult => {
  const resume = itemId === null ? undefined : readVideoProgress(itemId);
  const reportProgress = useCallback(
    (seconds: number, duration: number) => {
      if (itemId !== null) {
        writeVideoProgress(itemId, seconds, duration);
      }
    },
    [itemId],
  );

  return { reportProgress, resume };
};
