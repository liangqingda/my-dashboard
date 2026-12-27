/**
 * 技术笔记和语法讲解程序坞窗的后备阅读状态：页面不在时按笔记路径自取正文，
 * 复用页面同一个 `useActiveStudy` 完成翻篇。
 *
 * 学习笔记只读：正文由各仓库的写作技能 写入，这里没有保存 / 删除 / 归档，
 * 刷新正文照常只重读一次盘。页面还在时窗口走登记的 `MarkdownDockActions`，
 * 不实例化这份后备状态。
 */

import { useEffect, useMemo, useRef } from 'react';

import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { StudyRecord, StudyScope } from '@/utils/study-notes';
import { useActiveStudy } from '@/study/hooks/useActiveStudy';
import { useStudyNotes } from '@/study/hooks/useStudyNotes';
import { recordFolderKey } from '@/study/utils/study';

import type { DockMarkdownNote } from '../types';

/** 后备阅读状态的入参 */
type UseDockStudyMarkdownNoteOptions = {
  scope: StudyScope;
  /** 收坞快照里的中文标题：索引未回来时按标题兜底匹配 */
  title: string;
  /** 笔记相对仓库根目录的路径：身份优先按它匹配 */
  relativePath?: string;
};

/**
 * 按快照定位恢复一扇只读的学习笔记预览窗。
 *
 * @returns 当前记录、正文、位置与翻篇 / 刷新动作（只读，无保存 / 删除 / 归档）
 */
export const useDockStudyMarkdownNote = ({
  scope,
  title,
  relativePath,
}: UseDockStudyMarkdownNoteOptions): DockMarkdownNote & { refresh: () => Promise<void> } => {
  const list = useStudyNotes({ preferCache: true, scope });
  /** 后备窗口只在当前篇所在文件夹内翻篇，引用层仍能查全部记录 */
  const target = useMemo<StudyRecord | undefined>(
    () =>
      list.records.find((record) => record.path === relativePath) ??
      list.records.find((record) => record.title === title),
    [list.records, relativePath, title],
  );
  const folderKey = target === undefined ? undefined : recordFolderKey(target);
  const peers = useMemo(
    () =>
      list.records.filter(
        (record) => folderKey !== undefined && recordFolderKey(record) === folderKey,
      ),
    [list.records, folderKey],
  );
  const note = useActiveStudy({ notes: peers });
  const bootstrapped = useRef(false);

  /*
   * 索引回来之前挂载：记录还没取到就先不开；索引到位后 effect 重跑补上，
   * 不在首帧空等一个完整往返。
   */
  useEffect(() => {
    if (bootstrapped.current || target === undefined) {
      return;
    }

    bootstrapped.current = true;
    note.open(target);
  }, [note, target]);

  const activeNotePath = note.active?.path ?? relativePath ?? title;
  const index = peers.findIndex((record) => record.path === activeNotePath);
  const total = peers.length;

  /** 列表口径的翻篇动作 */
  const baseOnNext = total > 1 ? note.next : null;
  const baseOnPrevious = total > 1 ? note.previous : null;

  /**
   * 文件列表：只在当前篇所在文件夹内列这几篇，与页面预览同一套口径；点过去按记录路径打开。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      total === 0
        ? undefined
        : {
            activeId: note.active?.path ?? '',
            items: peers.map((record) => ({
              id: record.path,
              name: record.title,
            })),
            onSelect: (id) => {
              const targetRecord = peers.find(
                (record) => record.path === id,
              );

              if (targetRecord !== undefined) {
                note.open(targetRecord);
              }
            },
          },
    [note, peers, total],
  );

  /**
   * 正文内链：学习笔记的内链按**文件路径**命中（与页面预览同一份 `createNoteLink` 口径），
   * 后备窗不挂引用层返回，双链直接替换当前篇。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      list.records.length === 0
        ? undefined
        : createNoteLink(
            list.records,
            (record) => record.path,
            (record) => {
              note.open(record);
            },
          ),
    [list.records, note],
  );

  return {
    active: note.active,
    content: note.body,
    documents,
    noteLink,
    /** 索引读失败的原因：窗里据此区分「笔记没了」和「没读到」 */
    error: list.error,
    /** 索引还在读也算加载中：这扇窗要等索引到位才知道该开哪一篇 */
    indexLoading: list.loading,
    loading: note.loading || list.loading,
    onNext: baseOnNext,
    onPrevious: baseOnPrevious,
    position: index < 0 ? undefined : { index: index + 1, total },
    /** 只重读这一篇正文：学习笔记在页面上也没有别的写动作 */
    refresh: note.refresh,
    relativePath: note.active?.path ?? relativePath,
    title: note.active?.title ?? title,
  };
};
