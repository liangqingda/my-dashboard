/** 技术笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type { MarkdownPreviewDocuments } from '@/components/modals/MarkdownPreviewModal';
import type { TechRecord } from '@/utils/tech-notes';

import { NOTES_STORAGE_SCOPE } from '../constants';

type NotePreviewModalProps = {
  active: TechRecord | null;
  body: string | null;
  loading: boolean;
  /** 页面看得见的那份笔记列表：文件列表就列这几篇 */
  notes: TechRecord[];
  onClose: () => void;
  onNext: (() => void) | null;
  onOpen: (record: TechRecord) => void;
  onPrevious: (() => void) | null;
  /** 重取当前这一篇的正文：刷新只重读一次盘，不写库 */
  onRefresh: () => Promise<void>;
  opened: boolean;
  position: { index: number; total: number } | undefined;
};

const NotePreviewModal = ({
  active,
  body,
  loading,
  notes,
  onClose,
  onNext,
  onOpen,
  onPrevious,
  onRefresh,
  opened,
  position,
}: NotePreviewModalProps) => {
  /**
   * 文件列表（header 的列表图标）：就是页面看得见的那份笔记列表。
   * 点过去仍走页面的 `onOpen`，与列表点选同一条路。
   */
  const documents: MarkdownPreviewDocuments | undefined =
    active === null
      ? undefined
      : {
          activeId: active.note,
          items: notes.map((note) => ({
            id: note.note,
            name: note.title,
          })),
          onSelect: (id) => {
            const target = notes.find((note) => note.note === id);

            if (target !== undefined) {
              onOpen(target);
            }
          },
        };

  return (
    <MarkdownPreviewModal
      documents={documents}
      loading={loading}
      markdown={body ?? ''}
      onClose={onClose}
      onNext={onNext}
      onPrevious={onPrevious}
      onRefresh={onRefresh}
      opened={opened}
      position={position}
      relativePath={active?.note}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.title ?? ''}
    />
  );
};

export default NotePreviewModal;
