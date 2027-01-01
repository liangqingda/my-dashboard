/**
 * 记录列表行的置物架能力：一条记录的详情在不在架里、加入 / 移出。
 *
 * 英语知识库用这一份：身份只有 `recordId` 一条（`recordShelfId`），不像笔记那样还要比
 * 页面标识 + 标题，所以集合按 id 收。加入时拼的条目草稿（`recordShelfDraft`）来自 `@/shelf`，
 * 页面只给「记录 ID + 标题」。
 */

import { useCallback, useMemo } from 'react';

import {
  collectShelvedRecordIds,
  recordShelfDraft,
  recordShelfId,
} from '../utils/shelf-content';

import { useShelf } from './useShelf';

/** 一条记录在置物架里的身份：记录 ID 定身份，标题只给 tip 与窗标题 */
export type RecordShelfTarget = {
  /** 记录的 `<分类>:<键>`：架窗恢复时按它重取详情，也是条目 id 的末段 */
  recordId: string;
  /** 记录标题：置物架 tip 与恢复窗标题 */
  title: string;
};

/** `useRecordShelf` 的返回：列表行据此换按钮去向、触发收录，打开前判「已经在架里」 */
export type UseRecordShelfResult = {
  /** 本页已经在置物架里的记录 ID 集合 */
  shelvedRecordIds: ReadonlySet<string>;
  /** 加入 / 移出置物架；`sourceEl` 是被点的那颗图标，用作飞入动画的起点 */
  toggleRecordShelf: (
    record: RecordShelfTarget,
    sourceEl: HTMLElement | null,
  ) => void;
  /**
   * 这一条正收在置物架里：由置物架把那扇窗接回来，返回 `true`，
   * 调用方不要再开自己的详情弹窗。
   */
  openIfShelved: (record: RecordShelfTarget) => boolean;
};

export const useRecordShelf = (): UseRecordShelfResult => {
  const shelf = useShelf();

  const shelvedRecordIds = useMemo(
    () => collectShelvedRecordIds(shelf.entries),
    [shelf.entries],
  );

  const toggleRecordShelf = useCallback(
    ({ recordId, title }: RecordShelfTarget, sourceEl: HTMLElement | null) => {
      const id = recordShelfId(recordId);

      if (shelvedRecordIds.has(recordId)) {
        for (const entry of shelf.entries) {
          if (entry.kind === 'record-detail' && entry.id === id) {
            shelf.remove(entry.id);
          }
        }

        return;
      }

      shelf.collect(recordShelfDraft({ recordId, title }), sourceEl);
    },
    [shelf, shelvedRecordIds],
  );

  const openIfShelved = useCallback(
    ({ recordId, title }: RecordShelfTarget): boolean =>
      shelf.openIfShelved(recordShelfDraft({ recordId, title })),
    [shelf],
  );

  return useMemo(
    () => ({ shelvedRecordIds, openIfShelved, toggleRecordShelf }),
    [shelvedRecordIds, openIfShelved, toggleRecordShelf],
  );
};
