/**
 * 当前这扇架窗的「切换范围」格子：与 header 计数、← / → 步进、文件列表读**同一份**
 * `shelfStepEntries`——计数数哪几条，目录就列哪几条，不会出现「计数 2、下拉 6」。
 *
 * 判据与 `useShelfNav` 一致：只认点图标打开（`origin: 'shelf'`）的窗；页面里点开接管的窗
 * 不按架条目排，这里同样返回空范围。位置取值优先窗里正在显示的那一条，没收录时退回挂着的图标。
 */

import { useShelfOptional } from '@/shelf/hooks/useShelf';
import { shelfStepEntries } from '@/shelf/utils/shelf-window-target';
import type { ShelfEntry } from '@/shelf/types';
import { useSettings } from '@/settings/hooks/useSettings';

import type { FreeModalShelf } from '../types';

/** 解析格子只需要的身份字段：origin / 图标 id / 归属窗 id */
type ShelfIdentity = {
  origin?: FreeModalShelf['origin'];
  id?: string;
  surfaceId?: string;
};

export type ShelfStepEntries = {
  /** 计数与目录同读的这一组架条目；不可用时为空数组 */
  entries: readonly ShelfEntry[];
  /** 当前落在第几条（认不出格位为 -1） */
  index: number;
  /** 当前高亮条目的 id（认不出为 null） */
  activeId: string | null;
  /** 点某一条：切到对应架窗；范围不可用时为空动作 */
  onSelect: (id: string) => void;
};

export const useShelfStepEntries = (shelf: ShelfIdentity | undefined): ShelfStepEntries => {
  const context = useShelfOptional();
  const { settings } = useSettings();

  const onSelect = (id: string) => {
    context?.restore(id);
  };

  if (shelf?.origin !== 'shelf' || context === null || context.entries.length === 0) {
    return { entries: [], index: -1, activeId: null, onSelect };
  }

  const ownerId = context.windowOwnerId ?? shelf.surfaceId ?? shelf.id;
  const { entries: stepEntries, index } = shelfStepEntries(
    context.entries,
    shelf.id ?? null,
    ownerId ?? null,
    settings.shelfStepScope,
  );

  if (index < 0) {
    return { entries: [], index: -1, activeId: null, onSelect };
  }

  const activeId =
    context.activeEntryId !== null && stepEntries.some((entry) => entry.id === context.activeEntryId)
      ? context.activeEntryId
      : stepEntries[index].id;

  return { entries: stepEntries, index, activeId, onSelect };
};
