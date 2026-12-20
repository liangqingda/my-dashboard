/**
 * 关窗 / 收坞 / 卸载时落盘一次续播点：播放过程只更新内存快照（见 `useVideoResume`），
 * 存储写入只在离开时发生，不跟着 `timeupdate` 逐帧写。
 *
 * 传进来的落盘函数可以是几条（可见那支 + 锚点那支各一条），各自按自己的快照写。
 *
 * 刷新 / 关标签页 / 切到后台时 React 不跑 effect 清理，另挂 `pagehide` 与 `visibilitychange`
 * 补写一次——不然「点播放看到一半、刷新页面」这一趟就白看了。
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

    /** 两条落盘都按快照写、写过即清空，重复调用无副作用 */
    const save = () => {
      saveProgress();
      saveAnchorProgress?.();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        save();
      }
    };

    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      save();
    };
  }, [opened, saveAnchorProgress, saveProgress]);
};
