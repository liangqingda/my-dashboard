/**
 * 当前这扇坞窗的「切换范围」格子：与 header 计数、← / → 步进、文件列表读**同一份**
 * `dockStepShelf`——计数数哪几条，目录就列哪几条，不会出现「计数 2、下拉 6」。
 *
 * 判据与 `useDockNav` 一致：只认点图标打开（`origin: 'dock'`）的窗；页面里点开接管的窗
 * 不按坞条目排，这里同样返回空范围。位置取值优先窗里正在显示的那一条，没收录时退回挂着的图标。
 */

import { useDockOptional } from '@/dock/hooks/useDock';
import { dockStepShelf } from '@/dock/utils/dock-window-target';
import type { DockEntry } from '@/dock/types';
import { useSettings } from '@/settings/hooks/useSettings';

import type { FreeModalDock } from '../types';

/** 解析格子只需要的身份字段：origin / 图标 id / 归属窗 id */
type DockIdentity = {
  origin?: FreeModalDock['origin'];
  id?: string;
  surfaceId?: string;
};

export type DockShelf = {
  /** 计数与目录同读的这一组坞条目；不可用时为空数组 */
  entries: readonly DockEntry[];
  /** 当前落在第几条（认不出格位为 -1） */
  index: number;
  /** 当前高亮条目的 id（认不出为 null） */
  activeId: string | null;
  /** 点某一条：切到对应坞窗；范围不可用时为空动作 */
  onSelect: (id: string) => void;
};

export const useDockShelf = (dock: DockIdentity | undefined): DockShelf => {
  const context = useDockOptional();
  const { settings } = useSettings();

  const onSelect = (id: string) => {
    context?.restore(id);
  };

  if (dock?.origin !== 'dock' || context === null || context.entries.length === 0) {
    return { entries: [], index: -1, activeId: null, onSelect };
  }

  const ownerId = context.windowOwnerId ?? dock.surfaceId ?? dock.id;
  const { entries: shelf, index } = dockStepShelf(
    context.entries,
    dock.id ?? null,
    ownerId ?? null,
    settings.dockStepScope,
  );

  if (index < 0) {
    return { entries: [], index: -1, activeId: null, onSelect };
  }

  const activeId =
    context.activeEntryId !== null && shelf.some((entry) => entry.id === context.activeEntryId)
      ? context.activeEntryId
      : shelf[index].id;

  return { entries: shelf, index, activeId, onSelect };
};
