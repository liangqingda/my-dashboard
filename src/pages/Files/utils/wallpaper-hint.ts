import type { WallpaperEntryInfo } from '../types';

import { formatFileSize } from './files';

/**
 * 预览系统墙纸时加载层要说的那句话。
 *
 * 墙纸预览不是直接读盘：中间件要先备素材——高清素材不在本机就先按 Apple 的清单下一份，
 * 多帧的还要逐帧转成循环 GIF。这两步都可能几百毫秒到几十秒，转圈旁边必须写明在等什么。
 */
export const wallpaperLoadingHint = (
  wallpaper: WallpaperEntryInfo | undefined,
): string | undefined => {
  if (wallpaper === undefined) {
    return undefined;
  }

  if (!wallpaper.hasFullImage) {
    return wallpaper.assetBytes === null
      ? '正在下载高清素材…'
      : `正在下载高清素材（约 ${formatFileSize(wallpaper.assetBytes)}）…`;
  }

  return wallpaper.dynamic ? '正在生成动态预览…' : undefined;
};
