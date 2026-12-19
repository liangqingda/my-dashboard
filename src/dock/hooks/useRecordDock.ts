/**
 * 记录列表行的程序坞能力：一条记录的详情在不在坞里、加入 / 移出。
 *
 * 英语知识库用这一份：身份只有 `recordId` 一条（`recordDockId`），不像笔记那样还要比
 * 页面标识 + 标题，所以集合按 id 收。加入时拼的条目草稿（`recordDockDraft`）来自 `@/dock`，
 * 页面只给「记录 ID + 标题」。
 */

import { useCallback, useMemo } from 'react';

import {
  collectDockedRecordIds,
  recordDockDraft,
  recordDockId,
} from '../utils/dock-content';

import { useDock } from './useDock';

/** 一条记录在程序坞里的身份：记录 ID 定身份，标题只给 tip 与窗标题 */
export type RecordDockTarget = {
  /** 记录的 `<分类>:<键>`：坞窗恢复时按它重取详情，也是条目 id 的末段 */
  recordId: string;
  /** 记录标题：程序坞 tip 与恢复窗标题 */
  title: string;
};

/** `useRecordDock` 的返回：列表行据此换按钮去向、触发收录，打开前判「已经在坞里」 */
export type UseRecordDockResult = {
  /** 本页已经在程序坞里的记录 ID 集合 */
  dockedRecordIds: ReadonlySet<string>;
  /** 加入 / 移出程序坞；`sourceEl` 是被点的那颗图标，用作飞入动画的起点 */
  toggleRecordDock: (
    record: RecordDockTarget,
    sourceEl: HTMLElement | null,
  ) => void;
  /**
   * 这一条正收在程序坞里：由程序坞把那扇窗接回来，返回 `true`，
   * 调用方不要再开自己的详情弹窗。
   */
  openIfDocked: (record: RecordDockTarget) => boolean;
};

export const useRecordDock = (): UseRecordDockResult => {
  const dock = useDock();

  const dockedRecordIds = useMemo(
    () => collectDockedRecordIds(dock.entries),
    [dock.entries],
  );

  const toggleRecordDock = useCallback(
    ({ recordId, title }: RecordDockTarget, sourceEl: HTMLElement | null) => {
      const id = recordDockId(recordId);

      if (dockedRecordIds.has(recordId)) {
        for (const entry of dock.entries) {
          if (entry.kind === 'record-detail' && entry.id === id) {
            dock.remove(entry.id);
          }
        }

        return;
      }

      dock.collect(recordDockDraft({ recordId, title }), sourceEl);
    },
    [dock, dockedRecordIds],
  );

  const openIfDocked = useCallback(
    ({ recordId, title }: RecordDockTarget): boolean =>
      dock.openIfDocked(recordDockDraft({ recordId, title })),
    [dock],
  );

  return useMemo(
    () => ({ dockedRecordIds, openIfDocked, toggleRecordDock }),
    [dockedRecordIds, openIfDocked, toggleRecordDock],
  );
};
