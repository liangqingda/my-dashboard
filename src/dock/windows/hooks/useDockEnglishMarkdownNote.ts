/**
 * 英语笔记程序坞窗的后备阅读状态：页面不在时按笔记名自取正文，
 * 并用页面同一个 `useActiveNote` 完成翻篇、保存、刷新与删除。
 *
 * 页面还在时窗口走登记的 `MarkdownDockActions`，不实例化这份后备状态。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { NoteSummary } from '@/contracts/english-notes';
import { stepItem } from '@/utils/step-item';

import { MASTERED_GROUP_KEY } from '@/pages/EnglishReviewNotes/constants';
import { useActiveNote } from '@/pages/EnglishReviewNotes/hooks/useActiveNote';
import { useEnglishNotes } from '@/pages/EnglishReviewNotes/hooks/useEnglishNotes';
import {
  getNoteFileName,
  getNoteRelativePath,
} from '@/pages/EnglishReviewNotes/utils/notes';

/** 后备阅读状态的入参 */
type Params = {
  /** 收进程序坞时记下的笔记名（相对路径） */
  title: string;
};

/** 归档篇归「已归档」组，其余按分类键，与页面分组口径一致 */
const keyOf = (note: NoteSummary): string =>
  note.mastered ? MASTERED_GROUP_KEY : note.categoryKey;

/**
 * 按笔记名恢复一扇可读写的英语预览窗。
 *
 * @returns 当前笔记摘要、正文、位置与页面同一套动作
 */
export const useDockEnglishMarkdownNote = ({ title }: Params) => {
  const list = useEnglishNotes({ preferCache: true });
  /**
   * 归档不从坞窗发起（坞窗 header 没有那个勾选框）：真发生了也只是「文件挪了位置」，
   * 按页面同一条路重取一次列表即可；重取失败不影响这一扇窗的正文。
   */
  const onMastered = useCallback(() => {
    void list.reload().catch(() => {
      // 列表没重取到就先用现有摘要，页面那边的刷新还能再来一次
    });
  }, [list]);
  /** 后备窗口只在原分类 / 归档组内翻篇：归档篇归「已归档」组，与页面看板口径一致 */
  const target = useMemo(
    () => list.notes.find((note) => note.name === title),
    [list.notes, title],
  );
  const groupKey = target === undefined ? undefined : keyOf(target);
  const peers = useMemo(
    () =>
      list.notes.filter((note) => groupKey !== undefined && keyOf(note) === groupKey),
    [groupKey, list.notes],
  );
  const note = useActiveNote({
    notes: peers,
    onDeleted: list.removeSummary,
    onMastered,
    onSummary: list.applySummary,
  });
  const bootstrapped = useRef(false);
  const { open } = note;

  /**
   * 正文双链打开的引用栈：栈底是这扇窗原本那篇，每点一条双链把当前篇压进去再开目标。
   * 引用层只收返回按钮（见返回值的 `back`），不挂内容列表的翻篇箭头与计数；
   * 返回时弹出栈顶、按名字重取那一篇，栈空回到底层列表口径。
   */
  const [referenceStack, setReferenceStack] = useState<string[]>([]);
  const referenceMode = referenceStack.length > 0;

  const goBack = useCallback(() => {
    if (referenceStack.length === 0) {
      return;
    }

    const backName = referenceStack[referenceStack.length - 1];

    setReferenceStack(referenceStack.slice(0, -1));
    void open(backName);
  }, [open, referenceStack]);

  /*
   * 一挂载就按快照里的笔记名取正文，不等摘要列表：列表那份请求只为翻篇范围与位置，
   * 拖着它一起串行，慢网络下窗要多等一个完整往返，正文区就空在那儿（骨架也没得撑）。
   */
  useEffect(() => {
    if (bootstrapped.current) {
      return;
    }

    bootstrapped.current = true;
    void open(title);
  }, [open, title]);

  /** 翻篇后当前笔记以窗口里的 active 为准，不能一直按收坞时那篇算位置 */
  const activeName = note.active?.name ?? title;
  const index = peers.findIndex((item) => item.name === activeName);
  const total = peers.length;

  /** 翻到上一条 / 下一条：只在原分类 / 归档组内走，到头折回另一端 */
  const step = useCallback(
    (delta: number) => {
      const target = stepItem(peers, index, delta);

      if (target !== undefined) {
        void open(target.name);
      }
    },
    [index, peers, open],
  );

  /** 底层列表口径的翻篇动作：引用层不收，只在栈空时交给壳层 */
  const baseOnNext = total > 1 ? () => step(1) : null;
  const baseOnPrevious = total > 1 ? () => step(-1) : null;

  /** 换到文件列表里的另一篇：与翻篇同一条路（按笔记名重取正文）；这是底层列表的动作，清掉引用栈 */
  const openByName = useCallback(
    (name: string) => {
      setReferenceStack([]);
      void open(name);
    },
    [open],
  );
  /**
   * 文件列表：只在原分类 / 归档组内列这几篇，与页面弹窗同一套口径；
   * 页面当时是什么视图、怎么排的这里不知道，只保证按钮不会凭空消失。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      total === 0
        ? undefined
        : {
            activeId: activeName,
            items: peers.map((item) => ({
              id: item.name,
              name: getNoteFileName(item.name),
            })),
            onSelect: openByName,
          },
    [activeName, openByName, peers, total],
  );

  /**
   * 正文双链：在本仓库全部摘要里按记录 id 命中后压栈打开目标篇（窗口没有列表筛选，
   * 本来就是全量）；引用层的翻篇 / 计数由返回值按 `referenceMode` 收掉，只留返回按钮。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      list.notes.length === 0
        ? undefined
        : createNoteLink(
            list.notes,
            (item) => item.recordId,
            (item) => {
              setReferenceStack((prev) => [...prev, activeName]);
              void open(item.name);
            },
          ),
    [activeName, list.notes, open],
  );

  return {
    active: note.active,
    content: note.content,
    documents,
    noteLink,
    /** 摘要列表读失败的原因：窗里据此区分「笔记没了」和「没读到」 */
    error: list.error,
    /**
     * 摘要列表不影响「开哪一篇」：英语侧一挂载就按快照名字取正文，列表只为翻篇范围与位置，
     * 所以索引态不进加载、也不算「未匹配」。
     */
    indexLoading: false,
    /*
     * 只算正文那一段：加载中正文区必须是骨架，压到正文到位为止；
     * 摘要列表只影响翻篇范围与位置，不该拖着骨架不放。
     */
    loading: note.loading,
    /** 归档：勾选态、确认层与挪文件动作都由窗口自己的 `useActiveNote` 给 */
    mastery: note.mastery,
    /*
     * 引用层不跟内容列表走：翻篇箭头、计数都收掉，只留返回按钮；
     * 栈空（底层篇）才恢复列表口径的翻篇与位置。
     */
    back: referenceMode
      ? { label: '返回上一篇', onClick: goBack }
      : undefined,
    onNext: referenceMode ? null : baseOnNext,
    onPrevious: referenceMode ? null : baseOnPrevious,
    position:
      referenceMode || index < 0 ? undefined : { index: index + 1, total },
    refresh: note.refresh,
    relativePath: note.active
      ? getNoteRelativePath(note.active.name)
      : undefined,
    remove: note.remove,
    save: note.save,
    title: activeName,
  };
};
