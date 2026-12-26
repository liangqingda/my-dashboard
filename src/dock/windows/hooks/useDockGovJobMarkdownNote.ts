/**
 * 公考笔记程序坞窗的后备阅读状态：页面不在时按快照里的相对路径自取正文，
 * 复用页面同一个 `useActiveNote` 完成翻篇与刷新；只读，不挂保存 / 删除 / 编辑器。
 *
 * 页面还在时窗口走登记的 `MarkdownDockActions`，不实例化这份后备状态。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';

import { useActiveNote } from '@/pages/GovJobNotes/hooks/useActiveNote';
import { useGovJobNotes } from '@/pages/GovJobNotes/hooks/useGovJobNotes';

/** 后备阅读状态的入参 */
type Params = {
  /** 收坞快照里的中文标题：快照没记相对路径时按标题兜底匹配 */
  title: string;
  /** 条目相对 learn-gov-job 根目录的路径：身份优先按它匹配 */
  relativePath?: string;
};

/**
 * 按快照定位恢复一扇只读的公考预览窗。
 *
 * @returns 当前条目、正文、位置与翻篇 / 刷新动作，以及双链引用栈的返回按钮
 */
export const useDockGovJobMarkdownNote = ({ title, relativePath }: Params) => {
  const list = useGovJobNotes({ preferCache: true });
  /** 后备窗口只在原分类内翻篇，引用层仍能查全部条目 */
  const target = useMemo(
    () =>
      list.items.find((item) => item.name === relativePath) ??
      list.items.find((item) => item.title === title),
    [list.items, relativePath, title],
  );
  const peers = useMemo(
    () =>
      list.items.filter(
        (item) => target !== undefined && item.categoryKey === target.categoryKey,
      ),
    [list.items, target],
  );
  const note = useActiveNote({ items: peers });
  const bootstrapped = useRef(false);

  /**
   * 正文双链打开的引用栈：栈底是这扇窗原本那篇，每点一条双链把当前篇压进去再开目标。
   * 引用层只收返回按钮，不挂文件列表的翻篇箭头与计数；返回时弹出栈顶按路径找回那篇。
   */
  const [referenceStack, setReferenceStack] = useState<string[]>([]);
  const referenceMode = referenceStack.length > 0;

  const goBack = useCallback(() => {
    if (referenceStack.length === 0) {
      return;
    }

    const backName = referenceStack[referenceStack.length - 1];

    setReferenceStack(referenceStack.slice(0, -1));

    const backItem = list.items.find((item) => item.name === backName);

    if (backItem !== undefined) {
      note.open(backItem.name);
    }
  }, [list.items, note, referenceStack]);

  /*
   * 正文只能按已读到的摘要打开（`open` 认的是这份列表里的条目），所以等索引到位再开：
   * 索引回来之前挂载就先不开，effect 重跑补上。
   */
  useEffect(() => {
    if (bootstrapped.current || target === undefined) {
      return;
    }

    bootstrapped.current = true;
    note.open(target.name);
  }, [note, target]);

  const activeName = note.active?.name ?? relativePath ?? title;
  const index = peers.findIndex((item) => item.name === activeName);
  const total = peers.length;

  /** 文件列表口径的翻篇动作：引用层不收，只在栈空时交给壳层 */
  const baseOnNext = total > 1 ? () => note.step(1) : null;
  const baseOnPrevious = total > 1 ? () => note.step(-1) : null;

  /** 文件列表：只在原分类内列这几条，与页面弹窗同一套口径；点过去按路径打开 */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      total === 0
        ? undefined
        : {
            activeId: note.active?.name ?? '',
            items: peers.map((item) => ({
              id: item.name,
              name: item.title,
            })),
            onSelect: (id) => {
              const targetItem = peers.find((item) => item.name === id);

              if (targetItem !== undefined) {
                setReferenceStack([]);
                note.open(targetItem.name);
              }
            },
          },
    [note, peers, total],
  );

  /**
   * 正文双链：在本仓库全部条目里按记录 id 命中后压栈打开目标篇（窗口没有列表筛选，
   * 本来就是全量）；引用层的翻篇 / 计数由返回值按 `referenceMode` 收掉，只留返回按钮。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      list.items.length === 0
        ? undefined
        : createNoteLink(
            list.items,
            (item) => item.id,
            (item) => {
              setReferenceStack((prev) => [...prev, activeName]);
              note.open(item.name);
            },
          ),
    [activeName, list.items, note],
  );

  return {
    active: note.active,
    content: note.content,
    documents,
    noteLink,
    /** 索引读失败的原因：窗里据此区分「条目没了」和「没读到」 */
    error: list.error,
    /** 索引还在读也算加载中：这扇窗要等摘要到位才知道该开哪一篇 */
    indexLoading: list.loading,
    loading: note.loading || list.loading,
    /*
     * 引用层不跟文件列表走：翻篇箭头、计数都收掉，只留返回按钮；
     * 栈空（底层篇）才恢复列表口径的翻篇与位置。
     */
    back: referenceMode
      ? { label: '返回上一篇', onClick: goBack }
      : undefined,
    onNext: referenceMode ? null : baseOnNext,
    onPrevious: referenceMode ? null : baseOnPrevious,
    position:
      referenceMode || index < 0 ? undefined : { index: index + 1, total },
    /** 刷新只重读这一篇正文；公考页除阅读外不改任何东西 */
    refresh: note.refresh,
    relativePath: note.active?.name ?? relativePath,
    title: note.active?.title ?? title,
  };
};
