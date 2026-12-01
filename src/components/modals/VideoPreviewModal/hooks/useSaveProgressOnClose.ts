/**
 * 关窗 / 收坞 / 卸载时落盘一次续播点：播放过程只更新内存快照（见 `useVideoResume`），
 * 存储写入只在离开时发生，不跟着 `timeupdate` 逐帧写。
 *
 * 传进来的落盘函数可以是几条（可见那支 + 锚点那支各一条），各自按自己的快照写。
 */
import { useEffect } from 'react';

export const useSaveProgressOnClose = (
  opened: boolean,
  saveProgress: () => void,
  saveAnchorProgress?: () => void,
): void => {
  useEffect(() => {
    if (!opened) {
      return;
    }

    return () => {
      saveProgress();
      saveAnchorProgress?.();
    };
  }, [opened, saveAnchorProgress, saveProgress]);
};
