/**
 * 笔记列表行的置物架能力：整篇 Markdown 预览在不在架里、加入 / 移出。
 *
 * 英语笔记与技术笔记两页共用这一份：状态来源（`useShelf`）、身份判定（`collectShelvedNoteKeys` /
 * `isSameShelvedNote`）与加入时拼的条目草稿（`markdownShelfDraft`）全部来自 `@/shelf`，
 * 页面只给自己的页面标识与每行的「标题 + 相对路径」。
 *
 * 已在架里时按内容身份删条目（同一篇可能有老条目按标题拼 id，一并清掉），窗不跟着关——
 * 与预览弹窗 header 那颗同一口径。
 */

import { useCallback, useMemo } from 'react';

import {
  collectShelvedNoteKeys,
  isSameShelvedNote,
  markdownShelfDraft,
} from '../utils/shelf-content';

import { useShelf } from './useShelf';

/** 一行笔记在置物架里的身份：快照标题 + 相对记录仓库根目录的路径 */
export type NoteShelfTarget = {
  /** 笔记标题：置物架 tip、恢复窗标题与「同一篇」的判定都用它 */
  title: string;
  /** 相对记录仓库根目录的路径：架窗恢复时按它重取正文，也是条目 id 的末段 */
  relativePath: string;
  /** 这一篇所在的层级键链：置物架页段头的文件夹段靠它直达那一层，不传就只是不记 */
  trailKeys?: readonly string[];
};

/** `useNoteShelf` 的返回：列表行据此换按钮去向、触发收录，打开前判「已经在架里」 */
export type UseNoteShelfResult = {
  /** 本页已经在置物架里的整篇笔记名集合 */
  shelvedNoteKeys: ReadonlySet<string>;
  /** 加入 / 移出置物架；`sourceEl` 是被点的那颗图标，用作飞入动画的起点 */
  toggleNoteShelf: (
    note: NoteShelfTarget,
    sourceEl: HTMLElement | null,
  ) => void;
  /**
   * 页面里要开的这一篇置物架里正收着：由置物架把那扇窗接回来，返回 `true`，
   * 调用方不要再开自己的弹窗。页面弹窗本来就开着时不接管，交回页面自己装回。
   */
  openIfShelved: (note: NoteShelfTarget) => boolean;
};

export const useNoteShelf = (storageScope: string): UseNoteShelfResult => {
  const shelf = useShelf();

  const shelvedNoteKeys = useMemo(
    () => collectShelvedNoteKeys(shelf.entries, storageScope),
    [shelf.entries, storageScope],
  );

  const toggleNoteShelf = useCallback(
    (
      { relativePath, title, trailKeys }: NoteShelfTarget,
      sourceEl: HTMLElement | null,
    ) => {
      if (shelvedNoteKeys.has(title)) {
        for (const entry of shelf.entries) {
          if (isSameShelvedNote(entry, { storageScope, title })) {
            shelf.remove(entry.id);
          }
        }

        return;
      }

      shelf.collect(
        markdownShelfDraft({ relativePath, storageScope, title, trailKeys }),
        sourceEl,
      );
    },
    [shelf, shelvedNoteKeys, storageScope],
  );

  const openIfShelved = useCallback(
    ({ relativePath, title, trailKeys }: NoteShelfTarget): boolean =>
      shelf.openIfShelved(
        markdownShelfDraft({ relativePath, storageScope, title, trailKeys }),
      ),
    [shelf, storageScope],
  );

  return useMemo(
    () => ({ shelvedNoteKeys, openIfShelved, toggleNoteShelf }),
    [shelvedNoteKeys, openIfShelved, toggleNoteShelf],
  );
};
