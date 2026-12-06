/**
 * 文件夹瓦片的 props。
 */

import type { DragEvent } from 'react';

import type { FolderEntry } from '../types';

/** 网格里一条子文件夹的入参 */
export type FolderTileProps = {
  /** 文件夹摘要 */
  folder: FolderEntry;
  /**
   * 覆盖副文案的条目数：不传按 `folder.itemCount`（直属条目总数）显示。
   * 只挑一类文件的列表（背景选择弹窗只列图片）传入该类的可见计数，文案才对得上实际展示。
   */
  metaCount?: number;
  /** 正在打开这个文件夹：按钮暂不可点，计数位置显示进度 */
  loading?: boolean;
  /** 打开这个文件夹 */
  onOpen: (path: string) => void;
  /** hover 玻璃层不透明度（0–100），与文件瓦片同一档设置 */
  /** 当前正在被拖拽 */
  dragging?: boolean;
  /** 已在待拖拽区里：画一圈选中框，再点一下是移除 */
  pending?: boolean;
  /** 待拖拽模式：hover 只留「加入 / 移出待拖拽区」，重命名 / 删除不浮出 */
  hideActions?: boolean;
  /**
   * 图标的固定边长（px）：应用目录里给与应用图标同一个尺寸，别让文件夹按瓦片宽度铺满；
   * 不传就按瓦片宽度自适应（普通目录的观感）。
   */
  iconSize?: number;
  /** 拖拽进行中：文件名不弹 hover 提示（提示会挡在拖拽物上） */
  tipOff?: boolean;
  /** 是当前拖拽的放置目标 */
  dropActive?: boolean;
  /**
   * 直接拖模式下正往这一格里搬：`done / total` 让瓦片接着当进度条，
   * 不再弹一个盖住全屏的进度窗。
   */
  progress?: { done: number; total: number } | null;
  /**
   * 是禁用落点：直接拖模式下这一格自己在待拖拽区里，不能再往里放东西。
   * 画成虚线圈并把指针压暗，格子里补一句原因。
   */
  dropBlocked?: boolean;
  /** 开始拖拽本条 */
  onDragStartEntry?: () => void;
  /** 拖拽结束（松开 / 取消） */
  onDragEnd?: () => void;
  /** 拖拽经过本文件夹 */
  onDragOver?: (event: DragEvent<HTMLDivElement>) => void;
  /** 拖拽离开本文件夹 */
  onDragLeave?: () => void;
  /** 松手放入本文件夹 */
  onDrop?: () => void;
  /** 重命名这个文件夹 */
  onEdit?: () => void;
  /** 用 VSCode 打开这个文件夹（整层作为工作目录）；不传就没有那颗按钮 */
  onOpenInEditor?: () => void;
  /** 在访达中打开这个文件夹；不传就没有那颗按钮 */
  onOpenInFinder?: () => void;
  /**
   * 把这一条加入 / 移出待拖拽区；`sourceEl` 是整张瓦片，加入时用作飞入动画的起点。
   * 不传就没有那颗按钮。
   */
  onTogglePending?: (sourceEl: HTMLElement | null) => void;
  /** 请求删除这个文件夹（先弹二次确认） */
  onRequestDelete?: () => void;
};
