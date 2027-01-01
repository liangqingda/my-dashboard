/**
 * 瓦片 / 表格行操作按钮组的 props。
 *
 * 按钮画哪几颗由 `entry` 在组件内部派生（分类、是否系统应用），视图只给回调；
 * 不要在调用方再按 `category` / `system` 判一遍——那样两套视图就会各长一套规则。
 */

import type { AppEntry, FileEntry, FolderEntry } from '../types';

/** 条目类型：决定按钮 tooltip 与确认弹窗文案 */
export type EntryTileKind = 'folder' | 'file' | 'app';

/** 操作按钮组的入参 */
export type EntryTileActionsProps = {
  /** 这一条的本体：按钮集合按它的类型 / 分类 / 是否系统应用派生 */
  entry: FolderEntry | FileEntry | AppEntry;
  /** 这条媒体的预览已经在置物架里：置物架那颗按钮换成「从置物架移除」 */
  shelved?: boolean;
  /** 重命名本条（应用没有改名入口，传了也不会画） */
  onEdit?: () => void;
  /** 请求删除本条（先弹二次确认）；应用是「卸载」，系统自带应用整组不画 */
  onRequestDelete: () => void;
  /** 请求把这张图片设为桌面墙纸（先弹二次确认）；只有图片条目会画这颗 */
  onSetWallpaper?: () => void;
  /** 请求把这张图片设为网站背景（先弹二次确认）；只有图片条目会画这颗 */
  onSetSiteBackground?: () => void;
  /** 直接把这条媒体加入置物架（只有图片 / 视频会画这颗）；`sourceEl` 是飞行起点 */
  onMinimizeToShelf?: (sourceEl: HTMLElement | null) => void;
  /** 把这条媒体从置物架移除（这条已在架里时，那颗按钮换这个去向） */
  onRemoveFromShelf?: () => void;
  /** 用 VSCode 打开这个文件夹（整层作为工作目录）；只有文件夹会画这颗 */
  onOpenFolderInEditor?: () => void;
  /** 在访达中打开这个文件夹；只有文件夹会画这颗 */
  onOpenFolderInFinder?: () => void;
  /**
   * 用外部播放器打开这条视频（只有视频条目会画这颗，图标是播放器的应用图标）；
   * 绕开预览弹窗直接交给外部应用。
   */
  onOpenExternal?: () => void;
  /** 外部播放器名：那颗按钮的图标与提示文案都取自它 */
  externalApp?: string;
  /** 这条已在待拖拽区里：那一颗按钮换成「从待拖拽区移出」并亮成强调色 */
  pending?: boolean;
  /**
   * 把这一条加入 / 移出待拖拽区；`sourceEl` 是整张瓦片，加入时用作飞入动画的起点。
   * 不传就不画这颗按钮。
   */
  onTogglePending?: (sourceEl: HTMLElement | null) => void;
  /**
   * 只留「加入 / 移出待拖拽区」这一颗（待拖拽模式用）：那时整块瓦片是选中的点击区，
   * 重命名 / 删除这类会误伤的动作不该跟着浮出来。
   */
  onlyPending?: boolean;
  /** 外壳追加的 class，用于挂瓦片自己的 hover 显隐规则 */
  className?: string;
  /** 表格形态：去掉瓦片那套底片（背景 / 描边 / 阴影 / 圆角），按钮裸排在操作列里 */
  bare?: boolean;
};
