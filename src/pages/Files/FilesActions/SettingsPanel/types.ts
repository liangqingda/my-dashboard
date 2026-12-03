/**
 * 设置面板的入参：视频去向 / 视频与图片封面 / 瓦片尺寸 / 筛选用多选还是单选 / 页面安全锁，
 * 值都由页面持有并持久化，面板只负责改。
 */

import type {
  FilesViewMode,
  ImageThumbStyle,
  MoveMode,
  TypeFilterMode,
  VideoOpenMode,
  VideoThumbStyle,
} from '../../types';

/** 设置面板 props */
export type SettingsPanelProps = {
  /** 视频点击后：弹窗预览 / 外部应用 */
  videoOpenMode: VideoOpenMode;
  /** 外部打开用的应用名 */
  videoApp: string;
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 默认视频图标 */
  videoThumbStyle: VideoThumbStyle;
  /** 改视频封面 */
  onVideoThumbStyleChange: (style: VideoThumbStyle) => void;
  /** 图片瓦片封面摆什么：缩略图 / 默认图片图标 */
  imageThumbStyle: ImageThumbStyle;
  /** 改图片封面 */
  onImageThumbStyleChange: (style: ImageThumbStyle) => void;
  /** 改视频去向 */
  onVideoOpenModeChange: (mode: VideoOpenMode) => void;
  /** 改外部打开的应用 */
  onVideoAppChange: (app: string) => void;
  /** 截图落盘后是否把这一张收进程序坞；与视频预览设置面板里那一项是同一个值 */
  captureToDock: boolean;
  /** 改「截图后加入程序坞」 */
  onCaptureToDockChange: (enabled: boolean) => void;
  /** hover 玻璃层透明度（0–100） */
  /** 改 hover 玻璃层透明度 */
  /** 网格瓦片宽度（px） */
  tileWidth: number;
  /** 改网格瓦片宽度 */
  onTileWidthChange: (width: number) => void;
  /** 类型筛选：多选 / 单选 */
  filterMode: TypeFilterMode;
  /** 改类型筛选的操作方式 */
  onFilterModeChange: (mode: TypeFilterMode) => void;
  /** 列表是否按类型分组成段展示 */
  grouped: boolean;
  /** 改分组展示开关 */
  onGroupedChange: (enabled: boolean) => void;
  /** 拖拽移动走弹窗还是直接拖到列表里的文件夹 */
  moveMode: MoveMode;
  /** 改拖拽移动的走法 */
  onMoveModeChange: (mode: MoveMode) => void;
  /** 页面安全锁是否开启 */
  lockEnabled: boolean;
  /** 安全锁密码：空串表示还没设，此时开关不可开 */
  lockPassword: string;
  /** 改安全锁开关 */
  onLockEnabledChange: (enabled: boolean) => void;
  /** 改安全锁密码 */
  onLockPasswordChange: (password: string) => void;
  /** 当前展示形态：网格 / 表格 */
  view: FilesViewMode;
  /** 改展示形态 */
  onViewModeChange: (view: FilesViewMode) => void;
};
