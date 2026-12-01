/**
 * 应用级设置的存储键与默认值。
 *
 * 键名统一挂 `app:` 前缀：与页面自己的偏好（`files:*`、`english:*`）分开，
 * 清理某一页的存储不会把全站外观一起清掉。
 */

import type { AppSettings } from './types';

/** 整组设置存在这一个键里：一个对象，字段见 `types.ts` */
export const APP_SETTINGS_STORAGE_KEY = 'app:settings';

/** 毛玻璃浓度的取值范围（百分比） */
export const GLASS_STRENGTH_MIN = 0;

export const GLASS_STRENGTH_MAX = 100;

/**
 * 默认设置：毛玻璃按配方原样、收坞按钮只加入程序坞（不关窗）、
 * 预览默认续读 / 续播、换块走程序坞那套滑动（与加设置之前的口径对齐：之前是直接换，
 * 这里按用户要求默认改成滑动），不设背景、预览默认不全屏。
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  dockButton: 'collect',
  glassStrength: GLASS_STRENGTH_MAX,
  imageFullscreen: false,
  markdownFullscreen: false,
  resumePlayback: true,
  resumeReading: true,
  switchMotion: 'slide',
  videoFullscreen: false,
  wallpaper: null,
};
