/**
 * 「截图后加入程序坞」这一项：视频预览设置面板与文件页设置面板各有一个入口，
 * 值只有一份（`<页面标识>:video-preview` 里的 `captureToDock`），读写与广播都走 `utils/settings`。
 *
 * 文件页按自己的标识挂这份 hook，读的就是视频预览弹窗用的那个命名空间，
 * 所以两处改的始终是同一项：谁改完都发广播，开着的那几扇视频窗与另一处面板都会重读，
 * 不会各自停留在挂载那一刻的旧值。
 */

import { useCallback, useEffect, useState } from 'react';

import {
  readCaptureToDock,
  SETTINGS_CHANGED_EVENT,
  videoSettingsStorageKey,
  writeCaptureToDock,
} from '../utils/settings';

/** 这一项的返回：当前值与改值 */
export type UseCaptureToDockSettingResult = {
  /** 截图落盘后是否把这一张收进程序坞（默认开） */
  captureToDock: boolean;
  /** 改「截图后加入程序坞」 */
  setCaptureToDock: (next: boolean) => void;
};

/**
 * 读写视频预览设置里的「截图后加入程序坞」。
 *
 * @param storageScope 页面标识：与视频预览弹窗的入参同一份，拼法见 `@/utils/page-storage`
 */
export const useCaptureToDockSetting = (
  storageScope: string,
): UseCaptureToDockSettingResult => {
  const storageKey = videoSettingsStorageKey(storageScope);
  const [captureToDock, setValue] = useState<boolean>(() =>
    readCaptureToDock(storageKey),
  );

  /* 另一处面板或别的视频窗改完会广播：这里按存储重读，两处入口才显示同一个值 */
  useEffect(() => {
    const handleChanged = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storageKey) {
        setValue(readCaptureToDock(storageKey));
      }
    };

    window.addEventListener(SETTINGS_CHANGED_EVENT, handleChanged);

    return () =>
      window.removeEventListener(SETTINGS_CHANGED_EVENT, handleChanged);
  }, [storageKey]);

  const setCaptureToDock = useCallback(
    (next: boolean) => {
      setValue(next);
      writeCaptureToDock(storageKey, next);
    },
    [storageKey],
  );

  return { captureToDock, setCaptureToDock };
};
