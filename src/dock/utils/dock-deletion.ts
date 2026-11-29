/**
 * 内容源头被删掉时，程序坞里哪些条目跟着消失。
 *
 * 坞条目只记「内容定位」（笔记名 / 记录 ID / 路径），所以按快照里的定位匹配即可，
 * 不需要调用方知道条目 id 怎么拼。删掉的内容解析不出正文，图标留着只会点开一片占位，
 * 因此删除编排成功那一刻就把同源条目摘掉。
 */

import type { DockDeletedContent, DockEntry } from '../types';

/** 被删路径本身，或它下面的任何一条：删文件夹带走整棵子树 */
const isAtOrUnderPath = (candidate: string, path: string): boolean =>
  candidate === path || candidate.startsWith(`${path}/`);

/** 这一条坞条目指向的内容是否已经被删掉 */
const isDeletedContent = (
  entry: DockEntry,
  deleted: DockDeletedContent,
): boolean => {
  switch (deleted.kind) {
    case 'note':
      return (
        (entry.kind === 'markdown-preview' &&
          entry.snapshot.title === deleted.noteTitle) ||
        (entry.kind === 'markdown-section' &&
          entry.snapshot.noteTitle === deleted.noteTitle)
      );
    case 'record':
      return (
        entry.kind === 'record-detail' &&
        entry.snapshot.recordId === deleted.recordId
      );
    case 'media':
      return (
        (entry.kind === 'image-preview' || entry.kind === 'video-preview') &&
        isAtOrUnderPath(entry.snapshot.activeId, deleted.path)
      );
  }
};

/** 要摘掉的条目 id：同一份内容在坞里只一条，但笔记可能连着它的子区块一起走 */
export const dockEntryIdsOfDeletedContent = (
  entries: readonly DockEntry[],
  deleted: DockDeletedContent,
): string[] =>
  entries
    .filter((entry) => isDeletedContent(entry, deleted))
    .map((entry) => entry.id);
