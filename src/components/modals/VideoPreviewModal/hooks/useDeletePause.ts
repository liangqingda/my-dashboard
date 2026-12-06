/**
 * 删除确认期间暂停：确认层会盖住画面，开着时不该还在放；
 * 取消后只续上「这次被我们停下的」——原本就暂停的保持原状，不擅自开播。
 */

import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

type UseDeletePauseOptions = {
  /** 删除确认层是否开着：变回 `false` 时按暂停前的状态恢复 */
  blocked: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
};

/** 返回「打开确认层前先停住」的动作 */
export const useDeletePause = ({
  blocked,
  videoRef,
}: UseDeletePauseOptions): { pauseForDelete: () => void } => {
  /** 是不是这次为了确认层停的：取消后只恢复这一类 */
  const pausedForDelete = useRef(false);

  useEffect(() => {
    if (blocked || !pausedForDelete.current) {
      return;
    }

    pausedForDelete.current = false;

    const element = videoRef.current;

    if (element?.isConnected) {
      void element.play().catch(() => undefined);
    }
  }, [blocked, videoRef]);

  const pauseForDelete = () => {
    const element = videoRef.current;

    if (element !== null && !element.paused) {
      pausedForDelete.current = true;
      element.pause();
    }
  };

  return { pauseForDelete };
};
