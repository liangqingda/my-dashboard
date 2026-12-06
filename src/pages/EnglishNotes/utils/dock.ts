/**
 * 列表与程序坞的对照：本页的整篇笔记预览，哪几篇已经在坞里。
 *
 * 判定按**笔记名**（快照标题），不比条目 id：同一篇的 id 可能有两种拼法
 * （老条目只有标题、新条目带相对路径），按 id 比会把同一篇认成「不在坞里」，
 * 于是列表上再收一次就长出两个一模一样的图标。页面标识不是本页的不算，
 * 子区块预览这类别的窗口种类也不算。
 */

import type { DockEntry } from '@/dock/types';

import { NOTES_STORAGE_SCOPE } from '../constants';

/** 本页已在程序坞里的整篇笔记名集合 */
export const collectDockedNoteKeys = (
  entries: readonly DockEntry[],
): ReadonlySet<string> => {
  const keys = new Set<string>();

  for (const entry of entries) {
    if (
      entry.kind !== 'markdown-preview' ||
      entry.snapshot.storageScope !== NOTES_STORAGE_SCOPE
    ) {
      continue;
    }

    keys.add(entry.snapshot.title);
  }

  return keys;
};
