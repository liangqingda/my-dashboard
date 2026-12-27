/**
 * 播放器本体的两个手控动作：方向键快进 / 后退、空格与播放按钮的暂停 / 继续。
 * 都只跟当前挂上来的那支 `<video>` 与懒加载闸门打交道，不涉及翻篇与全屏，独立成 hook。
 */

import { useCallback, type RefObject } from 'react';

import type { FreeModalSeekDirection } from '@/components/modals/FreeModal/types';

import { seekTargetTime } from '../utils/seek';

import type { UseMediaGateResult } from './useMediaGate';

type UsePlaybackControlsOptions = {
  /** 当前可见那一支的元素；可见的那支才挂上来 */
  videoRef: RefObject<HTMLVideoElement | null>;
  /** 懒加载闸门：放行还没挂地址的片子先读起来 */
  mediaGate: UseMediaGateResult;
  /** 方向键快进 / 后退的步长（秒） */
  seekStep: number;
};

export const usePlaybackControls = ({
  videoRef,
  mediaGate,
  seekStep,
}: UsePlaybackControlsOptions) => {
  /** 方向键快进 / 后退；懒加载还没挂地址时这一下只负责把片子读起来 */
  const seekBy = (direction: FreeModalSeekDirection) => {
    const element = videoRef.current;

    /* 懒加载还没挂地址：挪不动，这一下只负责把片子读起来（时长都没解出来） */
    if (element === null || mediaGate.takeIdle(element, false)) {
      return;
    }

    element.currentTime = seekTargetTime(element, direction, seekStep);
  };

  /** 空格 / 按钮共用：视频还没解出画面时按了不动 */
  const togglePlay = useCallback(() => {
    const element = videoRef.current;

    /* 懒加载还没挂地址：这一下只记「要播」，等这一片就绪再真的放起来 */
    if (!element || mediaGate.takeIdle(element, true)) {
      return;
    }

    if (element.paused) {
      void element.play().catch(() => undefined);

      return;
    }

    element.pause();
  }, [mediaGate, videoRef]);

  return { seekBy, togglePlay };
};
