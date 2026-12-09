/**
 * 技术笔记程序坞窗的后备阅读状态：页面不在时按笔记路径自取正文，
 * 复用页面同一个技术 `useActiveNote` 完成翻篇与标熟。
 *
 * 技术笔记没有编辑器 / 保存 / 删除 / 筛选场景：后备路径只有「标熟」这一个写动作
 * （经本机接口改记录标记），刷新正文照常只重读一次盘。页面还在时窗口走登记的
 * `MarkdownDockActions`，不实例化这份后备状态。
 */

import { useEffect, useMemo, useRef } from 'react';

import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { TechRecord } from '@/utils/tech-notes';

import { useActiveNote } from '@/pages/TechNotes/hooks/useActiveNote';
import { useTechNotes } from '@/pages/TechNotes/hooks/useTechNotes';

/** 后备阅读状态的入参 */
type Params = {
  /** 收坞快照里的中文标题：索引未回来时按标题兜底匹配 */
  title: string;
  /** 笔记相对 learn-tech 根目录的路径：身份优先按它匹配 */
  relativePath?: string;
};

/**
 * 按快照定位恢复一扇只读的技术笔记预览窗。
 *
 * @returns 当前记录、正文、位置与翻篇 / 刷新动作（只读，无保存 / 删除）
 */
export const useDockTechMarkdownNote = ({ title, relativePath }: Params) => {
  const list = useTechNotes();
  const note = useActiveNote({
    notes: list.records,
    onMastered: () => {
      void list.reload();
    },
  });
  const bootstrapped = useRef(false);

  /** 优先按笔记路径定位，找不到再按中文标题兜底 */
  const target = useMemo<TechRecord | undefined>(
    () =>
      list.records.find((record) => record.note === relativePath) ??
      list.records.find((record) => record.title === title),
    [list.records, relativePath, title],
  );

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

  const activeNoteId = note.active?.note ?? relativePath ?? title;
  const index = list.records.findIndex((record) => record.note === activeNoteId);
  const total = list.records.length;

  /**
   * 文件列表：与技术笔记弹窗同一套口径，列索引里这几篇；点过去按记录路径打开。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      total === 0
        ? undefined
        : {
            activeId: note.active?.note ?? '',
            items: list.records.map((record) => ({
              id: record.note,
              name: record.title,
            })),
            onSelect: (id) => {
              const targetRecord = list.records.find(
                (record) => record.note === id,
              );

              if (targetRecord !== undefined) {
                note.open(targetRecord);
              }
            },
          },
    [list.records, note, total],
  );

  /**
   * 正文双链：与文件列表同一份索引，按记录 id 命中后换篇打开。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      list.records.length === 0
        ? undefined
        : {
            onOpen: (target) => {
              const targetRecord = list.records.find(
                (record) => record.id === target,
              );

              if (targetRecord !== undefined) {
                note.open(targetRecord);
              }
            },
          },
    [list.records, note],
  );

  return {
    active: note.active,
    content: note.content,
    documents,
    noteLink,
    /** 索引读失败的原因：窗里据此区分「笔记没了」和「没读到」 */
    error: list.error,
    loading: note.loading,
    /** 标熟状态：技术侧唯一的写动作，窗里按它画勾选框 */
    mastery: note.mastery,
    onNext: total > 1 ? () => note.step(1) : null,
    onPrevious: total > 1 ? () => note.step(-1) : null,
    position: index >= 0 ? { index: index + 1, total } : undefined,
    /** 只重读这一篇正文；技术侧除标熟外不改任何东西 */
    refresh: note.refresh,
    relativePath: note.active?.note ?? relativePath,
    remove: undefined,
    save: undefined,
    title: note.active?.title ?? title,
  };
};
