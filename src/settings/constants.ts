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

/** 程序坞里留几个视频的档位：1 个够「收起再点开」，每多一份就多留一路解码与缓冲 */
export const DOCK_VIDEO_LIMIT_MIN = 1;

export const DOCK_VIDEO_LIMIT_MAX = 4;

/**
 * 默认设置：配色固定浅色（跟随系统要自己选）、毛玻璃按配方原样、收坞按钮只加入程序坞（不关窗）、
 * 预览默认续读 / 续播、换块走程序坞那套滑动（与加设置之前的口径对齐：之前是直接换，
 * 这里按用户要求默认改成滑动），程序坞只保活一个视频、不设背景、预览默认不全屏；
 * 续读 / 续播默认只作用于程序坞恢复窗，页面弹窗每次从头读 / 从头播。
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  colorScheme: 'light',
  dockButton: 'collect',
  /* 打开一组收其它：与程序坞页「默认只展开第一组」同一套口径，同时只留一组摊开 */
  dockGroupAccordion: true,
  /* 跨组切整条程序坞：与加这项设置之前的口径一致，不动设置就还是原来那条路 */
  dockStepScope: 'all',
  dockVideoLimit: DOCK_VIDEO_LIMIT_MIN,
  glassStrength: GLASS_STRENGTH_MAX,
  imageFullscreen: false,
  markdownFullscreen: false,
  resumePlayback: true,
  resumeReading: true,
  resumeScope: 'dock',
  switchMotion: 'slide',
  videoFullscreen: false,
  wallpaper: null,
};
