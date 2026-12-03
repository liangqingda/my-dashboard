/**
 * 媒体改名后同步程序坞：坞里正收着的那条整条换到新路径。
 *
 * 页面里的改名与坞窗自己的改名都走这一份——谁先改的都不该留下指着旧路径的快照
 * （恢复出来取图必然失败）。不是媒体、或这条路径不在坞里时什么都不做。
 */

import type { MutableRefObject } from 'react';

import type { DockEntry, DockEntryDraft } from '../../types';
import { isAtOrUnderPath } from '../../utils/dock-deletion';
import { renameMediaDraft } from '../../utils/dock-content';

type Params = {
  entriesRef: MutableRefObject<DockEntry[]>;
  /** 换条目身份（改 id、换窗口槽位）：见 `useDockWindowEntryUpdate` */
  updateEntryContent: (fromId: string, draft: DockEntryDraft) => boolean;
};

/** 坞里指向这条路径（或它下面某一条）的媒体条目：正是当前那条、列表里任一条命中都算 */
const mediaEntryOfPath = (
  entries: readonly DockEntry[],
  path: string,
): DockEntry | null => {
  for (const entry of entries) {
    if (entry.kind !== 'image-preview' && entry.kind !== 'video-preview') {
      continue;
    }

    if (
      isAtOrUnderPath(entry.snapshot.activeId, path) ||
      entry.snapshot.items.some((item) => isAtOrUnderPath(item.id, path))
    ) {
      return entry;
    }
  }

  return null;
};

export const useDockRenameMediaEntry = ({
  entriesRef,
  updateEntryContent,
}: Params) => {
  /** 把坞里那条媒体换到新路径：新名字只落到「正是当前这一条」的标题上 */
  const renameMediaEntry = (
    fromPath: string,
    toPath: string,
    name: string,
  ): void => {
    const entry = mediaEntryOfPath(entriesRef.current, fromPath);

    if (entry === null) {
      return;
    }

    const draft = renameMediaDraft(entry, fromPath, toPath, name);

    if (draft !== null) {
      updateEntryContent(entry.id, draft);
    }
  };

  return { renameMediaEntry };
};
