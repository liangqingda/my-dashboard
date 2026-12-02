/**
 * 列表与程序坞的对照：本页的整篇笔记预览，哪几篇已经在坞里。
 *
 * 条目身份是 `markdown-preview:<页面标识>:<相对路径>`（见 `@/dock/utils/dock-content`），
 * 这里只按快照取回定位——页面标识不是本页的不算，子区块预览这类别的窗口种类也不算。
 * 快照没有相对路径时退回标题，与拼条目 id 时的兜底一致。
 */

import type { DockEntry } from '@/dock/types';

import { NOTES_STORAGE_SCOPE } from '../constants';

/** 本页已在程序坞里的整篇笔记键（相对路径；快照缺省时是标题，与条目 id 同源）集合 */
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

    keys.add(entry.snapshot.relativePath ?? entry.snapshot.title);
  }

  return keys;
};
