/**
 * 媒体瓦片的封面档：视频摆中间一帧 / 所选播放器的图标 / 视频种类图标，图片摆缩略图 / 图片种类图标。
 *
 * 这一档是文件页设置面板里的偏好，程序坞页按同一份摆瓦片——同一个设置在两个页面只能是同一种观感，
 * 所以「哪个档摆哪种图源、取不到图回落什么、哪种档收小盒」只在这里定一次：两页都从这里取，
 * 不在各自页面里再写一遍映射。键名沿用文件页那一份（设置面板在那里，老用户的档位已经存在里面，
 * 跟着「封面」这个叫法换键会把它清掉）。
 */

import type { GridTileMediaBox } from '@/components/panels/GridTile/types';
import { createChoiceCodec } from '@/utils/local-storage';
import { fileThumbUrl, videoAppIconUrl } from '@/utils/media-urls';
import { pageStorageScope, scopedStorageKey } from '@/utils/page-storage';

/** 视频瓦片封面：视频帧 / 外部播放器图标 / 默认（视频种类图标） */
export type VideoThumbStyle = 'frame' | 'app-icon' | 'icon';

/** 图片瓦片封面：缩略图 / 默认（图片种类图标） */
export type ImageThumbStyle = 'thumb' | 'icon';

/** 这一格摆哪种图源：`icon` 表示摆种类图标、不请求缩略图 */
export type MediaCoverSlot = 'thumb' | 'app-icon' | 'icon';

/** 有封面可言的媒体类型：视频看视频档，图片看图片档，其余种类没有封面 */
export type MediaCoverKind = 'video' | 'image';

/** 两档封面的当前取值：判「这一格摆哪种图源」时两样一起给 */
export type MediaCoverStyles = {
  /** 视频封面档 */
  videoThumbStyle: VideoThumbStyle;
  /** 图片封面档 */
  imageThumbStyle: ImageThumbStyle;
};

/** 封面档归文件页存：键落在 `/files` 这一页的命名空间里 */
const MEDIA_COVER_SCOPE = pageStorageScope('/files');

/** 视频封面的存储键 */
export const VIDEO_THUMB_STYLE_STORAGE_KEY = scopedStorageKey(
  MEDIA_COVER_SCOPE,
  'video-thumb-style',
);

/** 图片封面的存储键 */
export const IMAGE_THUMB_STYLE_STORAGE_KEY = scopedStorageKey(
  MEDIA_COVER_SCOPE,
  'image-thumb-style',
);

/**
 * 外部打开用的播放器名的存储键：封面摆播放器图标时取的就是它的图标，
 * 外部打开走的也是同一个名字——取图标与实际打开不能是两个应用。
 */
export const VIDEO_APP_STORAGE_KEY = scopedStorageKey(
  MEDIA_COVER_SCOPE,
  'video-app',
);

/** 视频封面的档位与默认值：脏值、缺失都回落视频帧（与文件页网格的默认观感一致） */
export const VIDEO_THUMB_STYLE_CODEC = createChoiceCodec<VideoThumbStyle>(
  ['frame', 'app-icon', 'icon'],
  'frame',
);

/** 图片封面的档位与默认值：脏值、缺失都回落缩略图 */
export const IMAGE_THUMB_STYLE_CODEC = createChoiceCodec<ImageThumbStyle>(
  ['thumb', 'icon'],
  'thumb',
);

/** 外部打开的默认应用：IINA（没装时中间件会回落到它名下，再不行才系统默认） */
export const DEFAULT_VIDEO_APP = 'IINA';

/** 归一播放器名：设置面板允许清空，空串回落默认播放器 */
export const resolveVideoApp = (stored: string): string =>
  stored.trim() || DEFAULT_VIDEO_APP;

/**
 * 这一格该摆哪一种图源：只有媒体条目有封面，其余种类一律摆种类图标。
 * 判据按档位走——视频的 `frame` 就是「摆一帧」，与图片的 `thumb` 落到同一档。
 */
export const coverSlotFor = (
  kind: MediaCoverKind,
  styles: MediaCoverStyles,
): MediaCoverSlot => {
  if (kind === 'image') {
    return styles.imageThumbStyle === 'icon' ? 'icon' : 'thumb';
  }

  if (styles.videoThumbStyle === 'app-icon') {
    return 'app-icon';
  }

  return styles.videoThumbStyle === 'icon' ? 'icon' : 'thumb';
};

/**
 * 图源地址：缩略图按瓦片宽度取档，播放器图标取所选应用的图标，摆种类图标时不发请求。
 * 取不到（转码不出来 / 播放器没图标）由调用方回落种类图标，这里不兜。
 */
export const coverUrlFor = (
  slot: MediaCoverSlot,
  target: { path: string; app?: string; thumbSize: number },
): string | null => {
  if (slot === 'icon') {
    return null;
  }

  if (slot === 'app-icon') {
    return videoAppIconUrl(target.app);
  }

  return fileThumbUrl(target.path, target.thumbSize);
};

/**
 * 图源盒形态：摆种类图标时盒随图标（省下的纵向空间给名称），播放器图标走 96 方盒，
 * 缩略图 / 视频帧铺满 16:10 的画面位。
 */
export const mediaBoxFor = (slot: MediaCoverSlot): GridTileMediaBox => {
  if (slot === 'icon') {
    return 'compact';
  }

  return slot === 'app-icon' ? 'square' : 'fill';
};
