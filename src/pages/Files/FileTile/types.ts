/**
 * 文件瓦片的 props。
 */

import type {
  FileEntry,
  ImageThumbStyle,
  VideoDuration,
  VideoThumbStyle,
} from '../types';

/** 网格里一条文件的入参 */
export type FileTileProps = {
  /** 文件摘要 */
  file: FileEntry;
  /**
   * 视频时长（秒）：有值时在体积右边补一道竖线与 `1:58:20`；
   * `null` 表示还没读到或读不出来，这一项整段不画。非视频传了也不显示。
   */
  durationSeconds?: VideoDuration;
  /** 当前正在被拖拽 */
  dragging?: boolean;
  /** 已在待拖拽区里：画一圈选中框，再点一下是移除 */
  pending?: boolean;
  /** 待拖拽模式：hover 只留「加入 / 移出待拖拽区」，重命名 / 删除不浮出 */
  hideActions?: boolean;
  /** 拖拽进行中：文件名不弹 hover 提示（提示会挡在拖拽物上） */
  tipOff?: boolean;
  /** 开始拖拽本条 */
  onDragStartEntry?: () => void;
  /** 拖拽结束（松开 / 取消） */
  onDragEnd?: () => void;
  /** 打开这个文件（视频 / 图片 / Markdown 会传，交给对应预览弹窗） */
  onOpen?: () => void;
  /** 用 VSCode 打开这个文本文件（列表摘要里 `editorOpenable` 为 true 的那些） */
  onOpenInEditor?: () => void;
  /** 用外部播放器打开这个视频（体积旁的小播放器图标点一下就走这里） */
  onOpenExternal?: (path: string) => void;
  /** 重命名这个文件 */
  onEdit?: () => void;
  /**
   * 把这一条加入 / 移出待拖拽区；`sourceEl` 是整张瓦片，加入时用作飞入动画的起点。
   * 不传就没有那颗按钮。
   */
  onTogglePending?: (sourceEl: HTMLElement | null) => void;
  /** 请求删除这个文件（先弹二次确认） */
  onRequestDelete?: () => void;
  /** 请求把这张图片设为桌面墙纸（先弹二次确认）；只有图片条目会传 */
  onSetWallpaper?: () => void;
  /** 请求把这张图片设为网站背景（先弹二次确认）；只有图片条目会传 */
  onSetSiteBackground?: () => void;
  /** 这条媒体的预览已经收在置物架里：置物架那颗按钮换成「从置物架移除」 */
  shelved?: boolean;
  /** 直接把这条媒体收进置物架；`sourceEl` 是整张瓦片，用来做飞入动画 */
  onMinimizeToShelf?: (sourceEl: HTMLElement | null) => void;
  /** 把这条媒体从置物架移除；已在架里时那颗按钮走这条 */
  onRemoveFromShelf?: () => void;
  /** hover 玻璃层透明度（0–100），页面设置里的滑块；缺省按 100 处理 */
  /** 缩略图请求档位（`@/utils/thumb-size` 的 `thumbSizeFor(tileWidth)`）：小瓦片不按 512 取图；缺省 512 */
  thumbSize?: number;
  /** 设置里选的播放器应用名：视频封面摆播放器图标时，图标随它变 */
  videoApp?: string;
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 默认视频图标；缺省视频帧 */
  videoThumbStyle?: VideoThumbStyle;
  /** 图片瓦片封面摆什么：缩略图 / 默认图片图标；缺省缩略图 */
  imageThumbStyle?: ImageThumbStyle;
};
