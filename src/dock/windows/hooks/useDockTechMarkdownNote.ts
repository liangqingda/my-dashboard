/**
 * 技术笔记程序坞窗的后备阅读状态：页面不在时按笔记路径自取正文，
 * 复用页面同一个技术 `useActiveNote` 完成翻篇与归档。
 *
 * 技术笔记没有编辑器 / 保存 / 删除 / 筛选场景：后备路径只有「归档」这一个写动作
 * （经本机接口改记录标记），刷新正文照常只重读一次盘。页面还在时窗口走登记的
 * `MarkdownDockActions`，不实例化这份后备状态。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { TechRecord } from '@/utils/tech-notes';
import { useActiveNote } from '@/tech/records/hooks/useActiveNote';
import { useTechNotes } from '@/tech/records/hooks/useTechNotes';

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
  const list = useTechNotes({ preferCache: true });
  /** 优先按笔记路径定位，找不到再按中文标题兜底 */
  const target = useMemo<TechRecord | undefined>(
    () =>
      list.records.find((record) => record.note === relativePath) ??
      list.records.find((record) => record.title === title),
    [list.records, relativePath, title],
  );

  /** 后备窗口只在原分类内翻篇（目录即 `solutions/<分类>` 这一层），引用层仍能查全部记录。 */
  const peers = useMemo(
    () =>
      list.records.filter(
        (record) =>
          target !== undefined && record.category === target.category,
      ),
    [list.records, target],
  );
  const note = useActiveNote({
    notes: peers,
    onMastered: () => {
      void list.reload();
    },
  });
  const bootstrapped = useRef(false);

  /**
   * 正文双链打开的引用栈：栈底是这扇窗原本那篇，每点一条双链把当前篇压进去再开目标。
   * 引用层只收返回按钮，不挂索引列表的翻篇箭头与计数；返回时弹出栈顶按路径找回那篇。
   */
  const [referenceStack, setReferenceStack] = useState<string[]>([]);
  const referenceMode = referenceStack.length > 0;
  const goBack = useCallback(() => {
    if (referenceStack.length === 0) {
      return;
    }

    const backPath = referenceStack[referenceStack.length - 1];

    setReferenceStack(referenceStack.slice(0, -1));

    const backRecord = list.records.find((record) => record.note === backPath);

    if (backRecord !== undefined) {
      note.open(backRecord);
    }
  }, [list.records, note, referenceStack]);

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
  const index = peers.findIndex((record) => record.note === activeNoteId);
  const total = peers.length;

  /** 索引列表口径的翻篇动作：引用层不收，只在栈空时交给壳层 */
  const baseOnNext = total > 1 ? () => note.step(1) : null;
  const baseOnPrevious = total > 1 ? () => note.step(-1) : null;

  /**
   * 文件列表：与技术笔记弹窗同一套口径，列索引里这几篇；点过去按记录路径打开。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      total === 0
        ? undefined
        : {
            activeId: note.active?.note ?? '',
            items: peers.map((record) => ({
              id: record.note,
              name: record.title,
            })),
            onSelect: (id) => {
              const targetRecord = peers.find((record) => record.note === id);

              if (targetRecord !== undefined) {
                setReferenceStack([]);
                note.open(targetRecord);
              }
            },
          },
    [peers, note, total],
  );

  /**
   * 正文双链：在本仓库全部记录里按记录 id 命中后压栈打开目标篇（窗口没有列表筛选，
   * 本来就是全量）；引用层的翻篇 / 计数由返回值按 `referenceMode` 收掉，只留返回按钮。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      list.records.length === 0
        ? undefined
        : createNoteLink(
            list.records,
            (record) => record.id,
            (record) => {
              setReferenceStack((prev) => [...prev, activeNoteId]);
              note.open(record);
            },
          ),
    [activeNoteId, list.records, note],
  );

  return {
    active: note.active,
    content: note.content,
    documents,
    noteLink,
    /** 索引读失败的原因：窗里据此区分「笔记没了」和「没读到」 */
    error: list.error,
    /** 索引还在读也算加载中：这扇窗要等索引到位才知道该开哪一篇 */
    indexLoading: list.loading,
    loading: note.loading || list.loading,
    /** 归档状态：技术侧唯一的写动作，窗里按它画勾选框 */
    mastery: note.mastery,
    /*
     * 引用层不跟索引列表走：翻篇箭头、计数都收掉，只留返回按钮；
     * 栈空（底层篇）才恢复列表口径的翻篇与位置。
     */
    back: referenceMode ? { label: '返回上一篇', onClick: goBack } : undefined,
    onNext: referenceMode ? null : baseOnNext,
    onPrevious: referenceMode ? null : baseOnPrevious,
    position:
      referenceMode || index < 0 ? undefined : { index: index + 1, total },
    /** 只重读这一篇正文；技术侧除归档外不改任何东西 */
    refresh: note.refresh,
    relativePath: note.active?.note ?? relativePath,
    remove: undefined,
    save: undefined,
    title: note.active?.title ?? title,
  };
};
