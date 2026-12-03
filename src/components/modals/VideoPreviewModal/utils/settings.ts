/**
 * 视频预览设置（`<页面标识>:video-preview`）的共用读写。
 *
 * 整组设置归 `useVideoSettings`，但单个字段也可能被别处的设置面板改——文件页设置面板的
 * 「截图后加入程序坞」就是同一个值。所以键的拼法、单项写入与页内广播都收在这里，
 * 两个入口不各写一份，也不会各自存一套。
 */

import { readStoredField, writeStoredField } from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import {
  CAPTURE_TO_DOCK_CODEC,
  SETTINGS_CAPABILITY,
  SETTINGS_FIELD,
} from '../constants';

/** 设置改动的页内广播：同一份设置被页面窗与各坞窗各挂一份，靠它让其余实例重读 */
export const SETTINGS_CHANGED_EVENT = 'video-preview-settings-changed';

/** 页面标识 → 这一页视频预览设置的存储键（`<页面标识>:video-preview`） */
export const videoSettingsStorageKey = (storageScope: string): string =>
  scopedStorageKey(storageScope, SETTINGS_CAPABILITY);

/** 广播「这个命名空间的设置变了」：收到的一侧按存储重读，不共用内存里的值 */
export const broadcastVideoSettingsChange = (storageKey: string): void => {
  window.dispatchEvent(
    new CustomEvent(SETTINGS_CHANGED_EVENT, { detail: storageKey }),
  );
};

/** 读「截图后加入程序坞」：缺省即开，只有用户显式关过才是 false */
export const readCaptureToDock = (storageKey: string): boolean =>
  readStoredField(
    storageKey,
    SETTINGS_FIELD.captureToDock,
    CAPTURE_TO_DOCK_CODEC,
  );

/** 写「截图后加入程序坞」并广播：视频预览设置与文件页设置两个入口共用这一条写入路径 */
export const writeCaptureToDock = (storageKey: string, next: boolean): void => {
  writeStoredField(
    storageKey,
    SETTINGS_FIELD.captureToDock,
    CAPTURE_TO_DOCK_CODEC,
    next,
  );
  broadcastVideoSettingsChange(storageKey);
};
