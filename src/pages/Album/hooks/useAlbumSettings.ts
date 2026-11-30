/**
 * 相册页设置的读写：只在挂载时读一次存储，之后以状态为准。
 *
 * 与文件页同一套编解码（`useStoredState`）：瓦片宽度读出来先吸到最近档位，
 * 免得旧存储值让分段按钮全不选中。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { snapTileWidth } from '@/utils/tile-width';

import {
  ALBUM_DIR_CODEC,
  ALBUM_DIR_STORAGE_KEY,
  GROUP_MODE_CODEC,
  GROUP_MODE_STORAGE_KEY,
  IMAGE_PREVIEW_FULLSCREEN_STORAGE_KEY,
  PREVIEW_FULLSCREEN_CODEC,
  TILE_WIDTH_CODEC,
  TILE_WIDTH_STORAGE_KEY,
  VEIL_OPACITY_CODEC,
  VEIL_OPACITY_STORAGE_KEY,
  VIDEO_PREVIEW_FULLSCREEN_STORAGE_KEY,
} from '../constants';
import type { UseAlbumSettingsResult } from '../types';

/** 相册页设置的读写 */
export const useAlbumSettings = (): UseAlbumSettingsResult => {
  const [dir, setDir] = useStoredState(ALBUM_DIR_STORAGE_KEY, ALBUM_DIR_CODEC);
  const [groupMode, setGroupMode] = useStoredState(
    GROUP_MODE_STORAGE_KEY,
    GROUP_MODE_CODEC,
  );
  const [storedTileWidth, setStoredTileWidth] = useStoredState(
    TILE_WIDTH_STORAGE_KEY,
    TILE_WIDTH_CODEC,
  );
  const [veilOpacity, setVeilOpacity] = useStoredState(
    VEIL_OPACITY_STORAGE_KEY,
    VEIL_OPACITY_CODEC,
  );
  const [imageFullscreen, setImageFullscreen] = useStoredState(
    IMAGE_PREVIEW_FULLSCREEN_STORAGE_KEY,
    PREVIEW_FULLSCREEN_CODEC,
  );
  const [videoFullscreen, setVideoFullscreen] = useStoredState(
    VIDEO_PREVIEW_FULLSCREEN_STORAGE_KEY,
    PREVIEW_FULLSCREEN_CODEC,
  );

  return {
    dir,
    groupMode,
    imageFullscreen,
    setDir,
    setGroupMode,
    setImageFullscreen,
    setTileWidth: (width: number) => setStoredTileWidth(snapTileWidth(width)),
    setVeilOpacity,
    setVideoFullscreen,
    tileWidth: snapTileWidth(storedTileWidth),
    veilOpacity,
    videoFullscreen,
  };
};
