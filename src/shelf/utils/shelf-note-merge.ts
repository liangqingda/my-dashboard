/**
 * 同一篇笔记在置物架里只留一条。
 *
 * 整篇预览的条目 id 由「页面标识 + 相对路径」拼成，相对路径是后加的：老条目只有标题，
 * 于是同一篇会被当成两条——架里并排两个一模一样的图标，删掉一个还剩一个；
 * 列表上「已在架里」也认不出来，再收一次又长出一个。
 * 这里按内容身份（`isSameShelvedNote`）合并，写的时候替换、读的时候折叠。
 */

import type { ShelfEntry } from '../types';

import { isSameShelvedNote } from './shelf-content';

/** 整篇笔记预览这一种条目：合并「同一篇」时只在这些之间比 */
type MarkdownNoteEntry = Extract<ShelfEntry, { kind: 'markdown-preview' }>;

/** 这一篇在架里的键：身份就是页面标识 + 笔记名 */
const noteKey = (entry: MarkdownNoteEntry): string =>
  `${entry.snapshot.storageScope}\n${entry.snapshot.title}`;

/**
 * 收新条目时用：把身份相同的那条剔掉，让新条目顶上去（同一条 id 不用剔，调用方已先判过）。
 * 别的种类的条目原样不动。
 */
export const dropSameNoteEntries = (
  entries: readonly ShelfEntry[],
  note: MarkdownNoteEntry,
): readonly ShelfEntry[] =>
  entries.filter(
    (candidate) => !isSameShelvedNote(candidate, note.snapshot),
  );

/**
 * 读存储时用：同一篇只留一条，**优先带相对路径的那条**（页面收架与列表图标都按它认），
 * 两条都没有才比新旧。返回的顺序由调用方重新排，这里只保证「一篇一条」。
 */
export const collapseSameNoteEntries = (
  entries: readonly ShelfEntry[],
): ShelfEntry[] => {
  const notes = new Map<string, MarkdownNoteEntry>();

  for (const entry of entries) {
    if (entry.kind !== 'markdown-preview') {
      continue;
    }

    const key = noteKey(entry);
    const kept = notes.get(key);

    if (kept === undefined) {
      notes.set(key, entry);

      continue;
    }

    const upgrade =
      kept.snapshot.relativePath === undefined &&
      (entry.snapshot.relativePath !== undefined ||
        kept.createdAt < entry.createdAt);

    if (upgrade) {
      notes.set(key, entry);
    }
  }

  return [
    ...entries.filter((entry) => entry.kind !== 'markdown-preview'),
    ...notes.values(),
  ];
};
