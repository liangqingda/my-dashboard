/** 英语笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import ConfirmModal from '@/components/modals/ConfirmModal';
import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewFilter,
  MarkdownPreviewMastered,
} from '@/components/modals/MarkdownPreviewModal';

import type { NoteDeleteMode, NoteSummary, UseNoteMasteryResult } from '../types';
import {
  NOTES_STORAGE_SCOPE,
  NOTE_MASTERED_HINTS,
  NOTE_MASTER_CONFIRM,
  createNoteRemove,
} from '../constants';
import NoteEditor from '../NoteEditor';
import { getNoteFileName, getNoteRelativePath } from '../utils/notes';
import { NOTE_SECTION_FOCUS } from '../utils/section-focus';

type NotePreviewModalProps = {
  active: NoteSummary | null;
  body: string | null;
  filter: MarkdownPreviewFilter;
  loading: boolean;
  /** 页面看得见的那份笔记列表（表格是行序、看板按列铺开）：文件列表就列这几篇 */
  notes: NoteSummary[];
  /** 从文件列表点选另一篇：与看板点选走同一条路（取正文、更新翻篇计数） */
  onOpen: (name: string) => void;
  onClose: () => void;
  onMinimize: () => void;
  onNext: (() => void) | null;
  onPrevious: (() => void) | null;
  onRefresh: (() => Promise<void>) | null;
  onSave: ((markdown: string) => Promise<{ notice?: string }>) | undefined;
  opened: boolean;
  position: { index: number; total: number } | undefined;
  remove: ((mode?: NoteDeleteMode) => Promise<void>) | undefined;
  /** 标熟：勾选框状态、二次确认层与真正挪文件（见 `hooks/useActiveNote.ts`） */
  mastery: UseNoteMasteryResult;
};

const NotePreviewModal = ({
  active,
  body,
  filter,
  loading,
  notes,
  onClose,
  onMinimize,
  onNext,
  onOpen,
  onPrevious,
  onRefresh,
  onSave,
  opened,
  position,
  remove,
  mastery,
}: NotePreviewModalProps) => {
  const removeNote = useMemo(
    () => (remove === undefined ? undefined : createNoteRemove(remove)),
    [remove],
  );
  /**
   * 标熟勾选框：勾选态直接来自这一篇的摘要（`mastered` 由读盘侧给出），
   * 已标熟或正在挪时不可点；点一下只交给页面开确认层，这里不自己改勾选态。
   */
  const mastered = useMemo<MarkdownPreviewMastered | undefined>(
    () =>
      active === null
        ? undefined
        : {
            checked: active.mastered,
            disabled: active.mastered || mastery.mastering,
            hint: active.mastered
              ? NOTE_MASTERED_HINTS.done
              : NOTE_MASTERED_HINTS.pending,
            onRequest: mastery.request,
          },
    [active, mastery.mastering, mastery.request],
  );
  /**
   * 文件列表（header 的列表图标）：就是页面看得见的那份笔记列表（表格是行序、看板按列铺开），
   * 不分目录、不按分类分组。点过去仍走页面的 `onOpen`，与列表点选同一条路。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      active === null
        ? undefined
        : {
            activeId: active.name,
            items: notes.map((note) => ({
              id: note.name,
              name: getNoteFileName(note.name),
            })),
            onSelect: onOpen,
          },
    [active, notes, onOpen],
  );

  return (
    <>
      <MarkdownPreviewModal
        Editor={NoteEditor}
        documents={documents}
        filter={filter}
        loading={loading}
        markdown={body ?? ''}
        mastered={mastered}
        onClose={onClose}
        onMinimize={onMinimize}
        onNext={onNext}
        onPrevious={onPrevious}
        onRefresh={onRefresh}
        onSave={onSave}
        opened={opened}
        position={position}
        relativePath={active ? getNoteRelativePath(active.name) : undefined}
        remove={removeNote}
        sectionFocus={NOTE_SECTION_FOCUS}
        storageScope={NOTES_STORAGE_SCOPE}
        title={active?.name ?? ''}
      />

      {/* 标熟的二次确认：挪文件不可撤销，先问一句；确认层盖在预览之上 */}
      <ConfirmModal
        confirmLabel="标熟"
        description={NOTE_MASTER_CONFIRM.description}
        loading={mastery.mastering}
        onCancel={mastery.cancel}
        onConfirm={mastery.confirm}
        opened={mastery.confirming}
        title={NOTE_MASTER_CONFIRM.title}
      />
    </>
  );
};

export default NotePreviewModal;
