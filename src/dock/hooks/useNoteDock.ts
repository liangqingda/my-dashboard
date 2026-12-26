/**
 * 笔记列表行的程序坞能力：整篇 Markdown 预览在不在坞里、加入 / 移出。
 *
 * 英语笔记与技术笔记两页共用这一份：状态来源（`useDock`）、身份判定（`collectDockedNoteKeys` /
 * `isSameDockedNote`）与加入时拼的条目草稿（`markdownDockDraft`）全部来自 `@/dock`，
 * 页面只给自己的页面标识与每行的「标题 + 相对路径」。
 *
 * 已在坞里时按内容身份删条目（同一篇可能有老条目按标题拼 id，一并清掉），窗不跟着关——
 * 与预览弹窗 header 那颗同一口径。
 */

import { useCallback, useMemo } from 'react';

import {
  collectDockedNoteKeys,
  isSameDockedNote,
  markdownDockDraft,
} from '../utils/dock-content';

import { useDock } from './useDock';

/** 一行笔记在程序坞里的身份：快照标题 + 相对记录仓库根目录的路径 */
export type NoteDockTarget = {
  /** 笔记标题：程序坞 tip、恢复窗标题与「同一篇」的判定都用它 */
  title: string;
  /** 相对记录仓库根目录的路径：坞窗恢复时按它重取正文，也是条目 id 的末段 */
  relativePath: string;
  /** 这一篇所在的层级键链：程序坞页段头的文件夹段靠它直达那一层，不传就只是不记 */
  trailKeys?: readonly string[];
};

/** `useNoteDock` 的返回：列表行据此换按钮去向、触发收录，打开前判「已经在坞里」 */
export type UseNoteDockResult = {
  /** 本页已经在程序坞里的整篇笔记名集合 */
  dockedNoteKeys: ReadonlySet<string>;
  /** 加入 / 移出程序坞；`sourceEl` 是被点的那颗图标，用作飞入动画的起点 */
  toggleNoteDock: (
    note: NoteDockTarget,
    sourceEl: HTMLElement | null,
  ) => void;
  /**
   * 页面里要开的这一篇程序坞里正收着：由程序坞把那扇窗接回来，返回 `true`，
   * 调用方不要再开自己的弹窗。页面弹窗本来就开着时不接管，交回页面自己装回。
   */
  openIfDocked: (note: NoteDockTarget) => boolean;
};

export const useNoteDock = (storageScope: string): UseNoteDockResult => {
  const dock = useDock();

  const dockedNoteKeys = useMemo(
    () => collectDockedNoteKeys(dock.entries, storageScope),
    [dock.entries, storageScope],
  );

  const toggleNoteDock = useCallback(
    (
      { relativePath, title, trailKeys }: NoteDockTarget,
      sourceEl: HTMLElement | null,
    ) => {
      if (dockedNoteKeys.has(title)) {
        for (const entry of dock.entries) {
          if (isSameDockedNote(entry, { storageScope, title })) {
            dock.remove(entry.id);
          }
        }

        return;
      }

      dock.collect(
        markdownDockDraft({ relativePath, storageScope, title, trailKeys }),
        sourceEl,
      );
    },
    [dock, dockedNoteKeys, storageScope],
  );

  const openIfDocked = useCallback(
    ({ relativePath, title, trailKeys }: NoteDockTarget): boolean =>
      dock.openIfDocked(
        markdownDockDraft({ relativePath, storageScope, title, trailKeys }),
      ),
    [dock, storageScope],
  );

  return useMemo(
    () => ({ dockedNoteKeys, openIfDocked, toggleNoteDock }),
    [dockedNoteKeys, openIfDocked, toggleNoteDock],
  );
};
