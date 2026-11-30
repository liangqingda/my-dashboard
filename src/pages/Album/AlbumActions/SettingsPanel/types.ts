/**
 * 相册设置面板的入参：只读值、只回调，持久化在 `useAlbumSettings`。
 */

import type { AlbumGroupMode } from '../../types';

/** 相册设置面板 */
export type AlbumSettingsPanelProps = {
  /** 分组展示方式 */
  groupMode: AlbumGroupMode;
  /** 瓦片宽度档位 */
  tileWidth: number;
  /** 悬浮玻璃透明度 */
  veilOpacity: number;
  /** 图片预览是否默认整屏 */
  imageFullscreen: boolean;
  /** 视频预览是否默认整屏 */
  videoFullscreen: boolean;
  /** 相册目录；空串表示默认目录 */
  dir: string;
  /** 是否正在打开目录选择框 */
  picking: boolean;
  /** 改分组方式 */
  onGroupModeChange: (mode: AlbumGroupMode) => void;
  /** 改瓦片宽度 */
  onTileWidthChange: (width: number) => void;
  /** 改悬浮玻璃透明度 */
  onVeilOpacityChange: (opacity: number) => void;
  /** 改图片预览默认整屏 */
  onImageFullscreenChange: (enabled: boolean) => void;
  /** 改视频预览默认整屏 */
  onVideoFullscreenChange: (enabled: boolean) => void;
  /** 打开目录选择框 */
  onPickDir: () => void;
};
