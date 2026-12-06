/** 英语笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewFilter,
} from '@/components/modals/MarkdownPreviewModal';

import type { NoteDeleteMode, NoteSummary } from '../types';
import { NOTES_STORAGE_SCOPE, createNoteRemove } from '../constants';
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
}: NotePreviewModalProps) => {
  const removeNote = useMemo(
    () => (remove === undefined ? undefined : createNoteRemove(remove)),
    [remove],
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
    <MarkdownPreviewModal
      Editor={NoteEditor}
      documents={documents}
      filter={filter}
      loading={loading}
      markdown={body ?? ''}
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
  );
};

export default NotePreviewModal;
