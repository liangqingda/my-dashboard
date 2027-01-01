/** 英语笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal, {
  createNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewShelfReference,
  MarkdownPreviewDocuments,
  MarkdownPreviewFilter,
  MarkdownPreviewMastered,
  MarkdownPreviewNoteLink,
  MarkdownSave,
} from '@/components/modals/MarkdownPreviewModal';
import type { FreeModalBack } from '@/components/modals/FreeModal/types';

import type { NoteDeleteMode, NoteSummary, UseNoteMasteryResult } from '../types';
import {
  NOTES_STORAGE_SCOPE,
  NOTE_MASTERED_HINTS,
  NOTE_MASTER_CONFIRM,
  NOTE_RESTORE_CONFIRM,
} from '../constants';
import NoteEditor from '../NoteEditor';
import { createNoteRemove } from '../utils/delete-note';
import { getNoteFileName, getNoteRelativePath } from '../utils/notes';
import { NOTE_SECTION_FOCUS } from '../utils/section-focus';

type NotePreviewModalProps = {
  active: NoteSummary | null;
  body: string | null;
  filter: MarkdownPreviewFilter;
  loading: boolean;
  /** 当前篇所在的那一列 / 文件夹里的笔记：文件列表、翻篇与计数都按这一份走 */
  notes: NoteSummary[];
  /** 双链的可命中范围：页面持有的全部笔记摘要（筛掉的也要能点开），不传就与 `notes` 同一份 */
  linkNotes?: NoteSummary[];
  /** 从文件列表点选另一篇：与看板点选走同一条路（取正文、更新翻篇计数） */
  onOpen: (name: string) => void;
  /** 正文双链点开另一篇：叠到引用层打开；不传就与 `onOpen` 同一条路 */
  onOpenNote?: (name: string) => void;
  onClose: () => void;
  onMinimize: () => void;
  onNext: (() => void) | null;
  onPrevious: (() => void) | null;
  onRefresh: (() => Promise<void>) | null;
  onSave: MarkdownSave | undefined;
  opened: boolean;
  position: { index: number; total: number } | undefined;
  remove: ((mode?: NoteDeleteMode) => Promise<void>) | undefined;
  /** 归档：勾选框状态、二次确认层与真正挪文件（见 `hooks/useActiveNote.ts`）；引用层不归档，不传 */
  mastery?: UseNoteMasteryResult;
  /** 叠层引用笔记：不画文件列表 / 归档 / 删除 / 编辑，header 带返回箭头并作为最上层弹窗让位底下那扇 */
  standalone?: boolean;
  /** header 最左的返回上一层动作：只有叠在主预览之上的引用层传 */
  back?: FreeModalBack;
  /** 引用层的去处：收在置物架里时交架窗自己画（见 `MarkdownPreviewShelfReference`） */
  reference?: MarkdownPreviewShelfReference;
  /** 这一篇所在的层级键链（不含根）：收进置物架后，置物架页的段头靠它直达那一层 */
  trailKeys?: readonly string[];
};

const NotePreviewModal = ({
  active,
  body,
  filter,
  loading,
  notes,
  linkNotes = notes,
  onClose,
  onMinimize,
  onNext,
  onOpen,
  onOpenNote,
  onPrevious,
  onRefresh,
  onSave,
  opened,
  position,
  remove,
  mastery,
  standalone = false,
  back,
  reference,
  trailKeys,
}: NotePreviewModalProps) => {
  /** 这一篇有没有关联记录：没有就只删原文，确认层不给「删哪一边」的勾选 */
  const hasRecord = active !== null && active.recordId !== '';

  /**
   * 删除：有没有关联记录决定确认层给不给勾选项——只有原文的过程记录（如
   * `notes/english-output-practice/`）只删原文，不出现一个勾了也没作用的 Record。
   */
  const removeNote = useMemo(
    () =>
      remove === undefined || standalone
        ? undefined
        : createNoteRemove(remove, hasRecord),
    [hasRecord, remove, standalone],
  );
  /**
   * 归档：勾选态来自这一篇的摘要（`mastered` 由读盘侧给出），只有正在挪时不可点——
   * 已归档再点一次就是取消归档，方向由 `hooks/useActiveNote.ts` 按现在的状态反过来。
   * 二次确认层画在预览弹窗自己身上，这里只把文案与动作交过去——同一份交互，
   * 从置物架窗口打开那一篇时也是这一套（走架窗动作表透传）。
   * 收进置物架后本弹窗只是隐藏（`opened` 为假），确认层交给架窗那边的同一份能力画，
   * 否则两层确认窗会一起弹出来。
   */
  const mastered = useMemo<MarkdownPreviewMastered | undefined>(
    () =>
      active === null || standalone || mastery === undefined
        ? undefined
        : {
            checked: active.mastered,
            confirming: mastery.confirming && opened,
            /* 确认层文案跟着方向走：没归档问「要归档吗」，已归档问「要取消吗」 */
            dialog: {
              ...(active.mastered ? NOTE_RESTORE_CONFIRM : NOTE_MASTER_CONFIRM),
              confirmLabel: active.mastered
                ? NOTE_RESTORE_CONFIRM.label
                : NOTE_MASTER_CONFIRM.label,
            },
            disabled: mastery.mastering,
            hint: active.mastered
              ? NOTE_MASTERED_HINTS.done
              : NOTE_MASTERED_HINTS.pending,
            mastering: mastery.mastering,
            onCancel: mastery.cancel,
            onConfirm: mastery.confirm,
            onRequest: mastery.request,
          },
    [active, mastery, opened, standalone],
  );
  /**
   * 文件列表（header 的列表图标）：只列当前篇所在的那一列 / 文件夹里的笔记，不跨分类铺开。
   * 点过去仍走页面的 `onOpen`，与列表点选同一条路。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      active === null || standalone
        ? undefined
        : {
            activeId: active.name,
            items: notes.map((note) => ({
              id: note.name,
              name: getNoteFileName(note.name),
            })),
            onSelect: onOpen,
          },
    [active, notes, onOpen, standalone],
  );

  /**
   * 正文双链：按记录 ID 在**全部笔记**里命中（列表筛选只决定展示哪些行，不改变仓库里有哪些笔记，
   * 指向被筛掉那一篇的双链照样要能打开），交 `onOpenNote` 叠到引用层；引用层里再点仍在同一层替换。
   * 真正找不到（记录已不存在）才不动作。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink | undefined>(
    () =>
      createNoteLink(
        linkNotes,
        (note) => note.recordId,
        (note) => (onOpenNote ?? onOpen)(note.name),
      ),
    [linkNotes, onOpen, onOpenNote],
  );

  return (
    <MarkdownPreviewModal
      Editor={standalone ? undefined : NoteEditor}
      airdrop={active ? { name: active.name, source: 'english-notes' } : undefined}
      back={back}
      documents={documents}
      filter={filter}
      loading={loading}
      markdown={body ?? ''}
      mastered={mastered}
      noteLink={noteLink}
      onClose={onClose}
      onMinimize={standalone ? undefined : onMinimize}
      onNext={onNext}
      onPrevious={onPrevious}
      onRefresh={onRefresh}
      onSave={standalone ? undefined : onSave}
      opened={opened}
      position={position}
      reference={standalone ? undefined : reference}
      relativePath={active ? getNoteRelativePath(active.name) : undefined}
      remove={removeNote}
      sectionFocus={standalone ? undefined : NOTE_SECTION_FOCUS}
      shelvable={!standalone}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.name ?? ''}
      topLayer={standalone}
      trailKeys={trailKeys}
    />
  );
};

export default NotePreviewModal;
