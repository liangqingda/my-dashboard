/**
 * 相册页常量：存储键、分组方式与默认值。
 *
 * 存储口径：所有设置都按页面名（`album`）分域存 localStorage，与文件页的键互不影响。
 */

import { createChoiceCodec, createRangedNumberCodec, FLAG_CODEC, STRING_CODEC } from '@/utils/local-storage';
import { DEFAULT_TILE_WIDTH, TILE_WIDTH_MAX, TILE_WIDTH_MIN, TILE_WIDTHS } from '@/utils/tile-width';
import { scopedStorageKey } from '@/utils/page-storage';

import type { AlbumGroupMode } from './types';

/** 相册页在 localStorage 里的命名空间 */
export const ALBUM_STORAGE_SCOPE = 'album';

/** 相册目录：空串表示用后端默认目录（`~/Pictures`） */
export const ALBUM_DIR_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'album-dir',
);

/** 分组展示方式：平铺 / 按类型 / 按年 / 按月 */
export const GROUP_MODE_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'group-mode',
);

/** 网格瓦片宽度（px，档位见 `@/utils/tile-width`） */
export const TILE_WIDTH_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'tile-width',
);

/** 悬浮玻璃透明度（0–100） */
export const VEIL_OPACITY_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'veil-opacity',
);

/** 图片预览默认整屏 */
export const IMAGE_PREVIEW_FULLSCREEN_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'image-preview-fullscreen',
);

/** 视频预览默认整屏 */
export const VIDEO_PREVIEW_FULLSCREEN_STORAGE_KEY = scopedStorageKey(
  ALBUM_STORAGE_SCOPE,
  'video-preview-fullscreen',
);

/** 分组方式的全部取值，也是存储校验的唯一名单 */
export const ALBUM_GROUP_MODES: readonly AlbumGroupMode[] = [
  'none',
  'type',
  'year',
  'month',
];

/** 默认按月份分组：相册最自然的浏览顺序，平铺留给不想分段的人 */
export const DEFAULT_GROUP_MODE: AlbumGroupMode = 'month';

/** 分组方式存取：认不出就回落默认 */
export const GROUP_MODE_CODEC = createChoiceCodec(
  ALBUM_GROUP_MODES,
  DEFAULT_GROUP_MODE,
);

/** 瓦片宽度存取：只收档位范围内的像素值，读出来再吸档 */
export const TILE_WIDTH_CODEC = createRangedNumberCodec(
  TILE_WIDTH_MIN,
  TILE_WIDTH_MAX,
  DEFAULT_TILE_WIDTH,
);

/** 悬浮玻璃透明度存取 */
export const VEIL_OPACITY_CODEC = createRangedNumberCodec(0, 100, 100);

/** 预览默认整屏存取 */
export const PREVIEW_FULLSCREEN_CODEC = FLAG_CODEC;

/** 相册目录存取：存原文，没写过给空串（交给后端默认目录） */
export const ALBUM_DIR_CODEC = STRING_CODEC;

/** 分组方式在设置面板里的文案 */
export const GROUP_MODE_OPTIONS: { label: string; value: AlbumGroupMode }[] = [
  { label: '平铺', value: 'none' },
  { label: '类型', value: 'type' },
  { label: '年', value: 'year' },
  { label: '月', value: 'month' },
];

/** 分组标题：类型分组的固定顺序与文案 */
export const KIND_LABELS = {
  image: '图片',
  video: '视频',
} as const;

/** 网格列间距（px）：与样式里的 `gap` 保持一致 */
export const ALBUM_GRID_GAP = 12;

/** 瓦片宽度可选档位（设置面板按钮直接用） */
export const ALBUM_TILE_WIDTHS = TILE_WIDTHS;

/** 加载骨架的瓦片条数 */
export const SKELETON_TILE_COUNT = 12;
