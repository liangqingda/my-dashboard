/**
 * 系统墙纸条目的归一化：中间件的 `wallpaper` 段收成页面类型。
 * 纯函数，脏字段就地按默认值收口；整段不是对象时返回 null，调用方当普通文件处理。
 */

import type { WallpaperEntryInfo } from '../types';

import { asNumber, isObject } from './normalize-primitives';

/**
 * 归一化 `{ dynamic, hasFullImage, assetBytes, width, height }`：
 * 两个布尔值只认 `=== true`，尺寸读不出数就按 0（页面据此不显示那一截），
 * 素材体积只有正数才算数，其余一律 null（确认层不承诺要下多少）。
 */
export const normalizeWallpaperInfo = (
  raw: unknown,
): WallpaperEntryInfo | null => {
  if (!isObject(raw)) {
    return null;
  }

  return {
    assetBytes:
      typeof raw.assetBytes === 'number' && raw.assetBytes > 0
        ? raw.assetBytes
        : null,
    dynamic: raw.dynamic === true,
    hasFullImage: raw.hasFullImage === true,
    height: asNumber(raw.height),
    width: asNumber(raw.width),
  };
};
