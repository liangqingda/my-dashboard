/**
 * 文件页的设置项（持久化到 localStorage）：视频点击后去哪儿（弹窗预览 / 外部应用）、
 * 网格瓦片宽度、hover 玻璃层透明度。
 *
 * 视频 / 图片瓦片的封面档与播放器名不在这里：它们由 `@/hooks/useMediaCover` 读同一组键，
 * 程序坞页也读那一份——同一个设置在两页只能是同一种观感，映射与默认值归 `@/utils/media-cover`。
 *
 * 「截图后是否收进程序坞」不在本页：它属于视频预览弹窗自己的设置面板（`useVideoSettings`），
 * 这里不另存一份、也不各自解释默认值。
 *
 * 后续再添设置项时按同样的形状加一对 codec + 键，不要在页面里各写一份存储逻辑。
 */

import { useMediaCover } from '@/hooks/useMediaCover';
import { useStoredState } from '@/hooks/useStoredState';
import {
  createChoiceCodec,
  createRangedNumberCodec,
  FLAG_CODEC,
  ON_FLAG_CODEC,
  STRING_CODEC,
} from '@/utils/local-storage';
import {
  DEFAULT_TILE_WIDTH,
  snapTileWidth,
  TILE_WIDTH_MAX,
  TILE_WIDTH_MIN,
} from '@/utils/tile-width';

import {
  GROUPED_DISPLAY_STORAGE_KEY,
  LOCK_ENABLED_STORAGE_KEY,
  LOCK_PASSWORD_STORAGE_KEY,
  MOVE_MODE_STORAGE_KEY,
  TILE_WIDTH_STORAGE_KEY,
  VIDEO_OPEN_MODE_STORAGE_KEY,
} from '../constants';
import type {
  ImageThumbStyle,
  MoveMode,
  VideoOpenMode,
  VideoThumbStyle,
} from '../types';

/** 视频去向：只有「弹窗」「外部」两档，脏值回落弹窗 */
const VIDEO_OPEN_MODE_CODEC = createChoiceCodec<VideoOpenMode>(
  ['preview', 'external'],
  'preview',
);

/** 拖拽移动的走法：只有「弹窗」「直接拖」两档，脏值回落弹窗 */
const MOVE_MODE_CODEC = createChoiceCodec<MoveMode>(['modal', 'direct'], 'modal');

/** 网格瓦片宽度：120–300 的像素值，读出来吸到 `TILE_WIDTHS` 里最近的一档（老存储值不在当前档位上） */
const TILE_WIDTH_CODEC = createRangedNumberCodec(
  TILE_WIDTH_MIN,
  TILE_WIDTH_MAX,
  DEFAULT_TILE_WIDTH,
);

/** 文件页设置的返回 */
export type UseFilesSettingsResult = {
  /** 视频点击后是弹窗预览还是外部应用打开 */
  videoOpenMode: VideoOpenMode;
  /** 外部打开用的应用名；空串表示用默认播放器 */
  videoApp: string;
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 视频种类图标（档位映射见 `@/utils/media-cover`） */
  videoThumbStyle: VideoThumbStyle;
  /** 改视频封面 */
  setVideoThumbStyle: (style: VideoThumbStyle) => void;
  /** 图片瓦片封面摆什么：缩略图 / 图片种类图标（档位映射见 `@/utils/media-cover`） */
  imageThumbStyle: ImageThumbStyle;
  /** 改图片封面 */
  setImageThumbStyle: (style: ImageThumbStyle) => void;
  /** 改视频去向 */
  setVideoOpenMode: (mode: VideoOpenMode) => void;
  /** 改外部打开用的应用 */
  setVideoApp: (app: string) => void;
  /** 网格瓦片宽度（px）：只会是 `TILE_WIDTHS` 里的一档，是列宽基准（实际列宽由列数均分铺满） */
  tileWidth: number;
  /** 改网格瓦片宽度 */
  setTileWidth: (width: number) => void;
  /** 拖拽移动走弹窗还是直接拖到列表里的文件夹 */
  moveMode: MoveMode;
  /** 改拖拽移动的走法 */
  setMoveMode: (mode: MoveMode) => void;
  /** 列表是否按类型分组成段展示 */
  grouped: boolean;
  /** 改分组展示开关 */
  setGrouped: (enabled: boolean) => void;
  /** 页面安全锁是否开启 */
  lockEnabled: boolean;
  /** 安全锁密码；空串表示还没设，此时锁不生效 */
  lockPassword: string;
  /** 改安全锁开关 */
  setLockEnabled: (enabled: boolean) => void;
  /** 改安全锁密码 */
  setLockPassword: (password: string) => void;
};

/** 文件页设置的读写：只在挂载时读一次存储，之后以状态为准 */
export const useFilesSettings = (): UseFilesSettingsResult => {
  const [videoOpenMode, setVideoOpenMode] = useStoredState(
    VIDEO_OPEN_MODE_STORAGE_KEY,
    VIDEO_OPEN_MODE_CODEC,
  );
  /** 封面档与播放器名归共享那一份：程序坞页读同一组键，两页的观感才一致 */
  const {
    imageThumbStyle,
    setImageThumbStyle,
    setVideoApp,
    setVideoThumbStyle,
    videoApp,
    videoThumbStyle,
  } = useMediaCover();
  const [storedTileWidth, setStoredTileWidth] = useStoredState(
    TILE_WIDTH_STORAGE_KEY,
    TILE_WIDTH_CODEC,
  );
  const [moveMode, setMoveMode] = useStoredState(
    MOVE_MODE_STORAGE_KEY,
    MOVE_MODE_CODEC,
  );
  const [grouped, setGrouped] = useStoredState(
    GROUPED_DISPLAY_STORAGE_KEY,
    ON_FLAG_CODEC,
  );
  const [lockEnabled, setLockEnabled] = useStoredState(
    LOCK_ENABLED_STORAGE_KEY,
    FLAG_CODEC,
  );
  const [lockPassword, setLockPassword] = useStoredState(
    LOCK_PASSWORD_STORAGE_KEY,
    STRING_CODEC,
  );

  /** 存储里可能留着老档位（168 / 184 / 248 这类），读出来先吸到最近的档位再交给分段按钮与网格 */
  const tileWidth = snapTileWidth(storedTileWidth);

  return {
    grouped,
    imageThumbStyle,
    lockEnabled,
    lockPassword,
    moveMode,
    setGrouped,
    setImageThumbStyle,
    setLockEnabled,
    setLockPassword,
    setMoveMode,
    setTileWidth: (width: number) => setStoredTileWidth(snapTileWidth(width)),
    setVideoApp,
    setVideoOpenMode,
    setVideoThumbStyle,
    tileWidth,
    videoApp,
    videoOpenMode,
    videoThumbStyle,
  };
};
