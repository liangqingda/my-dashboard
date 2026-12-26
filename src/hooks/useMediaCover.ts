/**
 * 媒体瓦片封面档的读写：视频摆帧 / 播放器图标 / 种类图标，图片摆缩略图 / 种类图标。
 * 文件页设置面板改它，程序坞页按同一份摆瓦片——键名、默认值、脏值回落都只在
 * `@/utils/media-cover` 定一次，两页读的是同一组键，这里只管把状态接起来。
 *
 * 播放器名也一起返回：封面摆播放器图标时取的就是它的图标，外部打开用的也是同一个名字。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { STRING_CODEC } from '@/utils/local-storage';
import {
  IMAGE_THUMB_STYLE_CODEC,
  IMAGE_THUMB_STYLE_STORAGE_KEY,
  resolveVideoApp,
  VIDEO_APP_STORAGE_KEY,
  VIDEO_THUMB_STYLE_CODEC,
  VIDEO_THUMB_STYLE_STORAGE_KEY,
} from '@/utils/media-cover';
import type { ImageThumbStyle, VideoThumbStyle } from '@/utils/media-cover';

/** 封面档与播放器名的当前取值 */
export type UseMediaCoverResult = {
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 视频种类图标 */
  videoThumbStyle: VideoThumbStyle;
  /** 改视频封面 */
  setVideoThumbStyle: (style: VideoThumbStyle) => void;
  /** 图片瓦片封面摆什么：缩略图 / 图片种类图标 */
  imageThumbStyle: ImageThumbStyle;
  /** 改图片封面 */
  setImageThumbStyle: (style: ImageThumbStyle) => void;
  /** 外部打开用的应用名；空串已归一成默认播放器 */
  videoApp: string;
  /** 改外部打开用的应用（设置面板按输入原样写，空串在读出时归一） */
  setVideoApp: (app: string) => void;
};

/** 封面档的读写：只在挂载时读一次存储，之后以状态为准 */
export const useMediaCover = (): UseMediaCoverResult => {
  const [videoThumbStyle, setVideoThumbStyle] = useStoredState(
    VIDEO_THUMB_STYLE_STORAGE_KEY,
    VIDEO_THUMB_STYLE_CODEC,
  );
  const [imageThumbStyle, setImageThumbStyle] = useStoredState(
    IMAGE_THUMB_STYLE_STORAGE_KEY,
    IMAGE_THUMB_STYLE_CODEC,
  );
  const [storedApp, setVideoApp] = useStoredState(
    VIDEO_APP_STORAGE_KEY,
    STRING_CODEC,
  );

  return {
    imageThumbStyle,
    setImageThumbStyle,
    setVideoApp,
    setVideoThumbStyle,
    videoApp: resolveVideoApp(storedApp),
    videoThumbStyle,
  };
};
