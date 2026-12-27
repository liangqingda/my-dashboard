/**
 * 媒体预览窗（图片 / 视频）在点图标恢复的坞窗里，目录下拉与 header 计数读**同一份**
 * 坞条目格子（`useDockShelf`）：计数数哪几条，下拉就列哪几条，点一条 `restore(id)` 切坞窗。
 * 页面唤起 / 页面来源接管的窗不满足条件时返回 `undefined`，调用方回退自己的媒体批次列表。
 */

import type { PreviewItem } from '@/components/panels/PreviewItemList/types';

import type { FreeModalDock } from '../types';

import { useDockShelf } from './useDockShelf';

/** 坞格子转成的目录下拉条目 */
export type DockShelfItems = {
  /** 当前高亮条目的 id（认不出格位时回退第一条） */
  activeId: string;
  /** 坞条目列表（顺序即格子顺序） */
  items: PreviewItem[];
  /** 点某一条：切到对应坞窗；范围不可用时为空动作 */
  onSelect: (id: string) => void;
};

/**
 * @param dock 弹窗外壳持有的程序坞描述（只取身份字段；普通弹窗为 undefined）
 * @param dockWindow 是否点图标打开的坞窗（页面唤起接管的窗不算）
 */
export const useDockShelfItems = (
  dock: { origin?: FreeModalDock['origin']; id?: string; surfaceId?: string } | undefined,
  dockWindow: boolean,
): DockShelfItems | undefined => {
  const shelf = useDockShelf(dock);

  if (!dockWindow || shelf.entries.length === 0) {
    return undefined;
  }

  return {
    activeId: shelf.activeId ?? shelf.entries[0].id,
    items: shelf.entries.map((entry) => ({ id: entry.id, name: entry.title })),
    onSelect: shelf.onSelect,
  };
};
