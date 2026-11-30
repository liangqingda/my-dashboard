/**
 * 相册瓦片的入参。
 */

import type { AlbumItem } from '../types';

/** 一块相册瓦片 */
export type AlbumTileProps = {
  /** 这一条媒体 */
  item: AlbumItem;
  /** 悬浮玻璃透明度（0–100），直接透传给遮罩层 */
  veilOpacity: number;
  /** 打开预览 */
  onOpen: (item: AlbumItem) => void;
};
