/**
 * 媒体预览窗（图片 / 视频）在点图标恢复的架窗里，目录下拉与 header 计数读**同一份**
 * 架条目格子（`useShelfStepEntries`）：计数数哪几条，下拉就列哪几条，点一条 `restore(id)` 切架窗。
 * 页面唤起 / 页面来源接管的窗不满足条件时返回 `undefined`，调用方回退自己的媒体批次列表。
 */

import type { PreviewItem } from '@/components/panels/PreviewItemList/types';

import type { FreeModalShelf } from '../types';

import { useShelfStepEntries } from './useShelfStepEntries';

/** 架格子转成的目录下拉条目 */
export type ShelfStepList = {
  /** 当前高亮条目的 id（认不出格位时回退第一条） */
  activeId: string;
  /** 架条目列表（顺序即格子顺序） */
  items: PreviewItem[];
  /** 点某一条：切到对应架窗；范围不可用时为空动作 */
  onSelect: (id: string) => void;
};

/**
 * @param shelf 弹窗外壳持有的置物架描述（只取身份字段；普通弹窗为 undefined）
 * @param shelfWindow 是否点图标打开的架窗（页面唤起接管的窗不算）
 */
export const useShelfStepList = (
  shelf: { origin?: FreeModalShelf['origin']; id?: string; surfaceId?: string } | undefined,
  shelfWindow: boolean,
): ShelfStepList | undefined => {
  const stepEntries = useShelfStepEntries(shelf);

  if (!shelfWindow || stepEntries.entries.length === 0) {
    return undefined;
  }

  return {
    activeId: stepEntries.activeId ?? stepEntries.entries[0].id,
    items: stepEntries.entries.map((entry) => ({ id: entry.id, name: entry.title })),
    onSelect: stepEntries.onSelect,
  };
};
