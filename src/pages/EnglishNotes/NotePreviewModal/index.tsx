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
import { getNoteRelativePath, listNoteDocuments } from '../utils/notes';

type NotePreviewModalProps = {
  active: NoteSummary | null;
  body: string | null;
  filter: MarkdownPreviewFilter;
  loading: boolean;
  /** 全部笔记摘要：用来算「这一篇所处位置还有哪些 .md」 */
  notes: NoteSummary[];
  /** 从同位置列表点选另一篇：与看板点选走同一条路（取正文、更新翻篇计数） */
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
   * 同位置的笔记列表（header 的列表图标）：这一篇所在分类目录里的其他 .md。
   * 目录与条目由摘要列表算，点过去仍走页面的 `onOpen`，与看板点选同一条路。
   */
  const documents = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      active === null
        ? undefined
        : { ...listNoteDocuments(notes, active.name), onSelect: onOpen },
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
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.name ?? ''}
    />
  );
};

export default NotePreviewModal;
