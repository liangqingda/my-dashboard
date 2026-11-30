/**
 * 相册标题栏操作的入参。
 */

import type { UseAlbumSettingsResult } from '../types';

/** 相册标题栏操作 */
export type AlbumActionsProps = {
  /** 页面设置：面板只读值、只回调 */
  settings: UseAlbumSettingsResult;
};
