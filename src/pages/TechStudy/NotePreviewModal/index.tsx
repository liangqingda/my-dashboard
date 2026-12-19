/** 学习笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type { MarkdownPreviewDocuments, MarkdownPreviewNoteLink } from '@/components/modals/MarkdownPreviewModal';
import type { StudyRecord } from '@/utils/study-notes';

import { STUDY_STORAGE_SCOPE } from '../constants';

type NotePreviewModalProps = {
  active: StudyRecord | null;
  body: string | null;
  loading: boolean;
  /** 页面看得见的那份列表：文件列表就列这几篇 */
  notes: StudyRecord[];
  onClose: () => void;
  onNext: (() => void) | null;
  onOpen: (record: StudyRecord) => void;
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
  /** 文件列表（header 的列表图标）：就是页面看得见的那份笔记，点过去仍走页面的 `onOpen` */
  const documents: MarkdownPreviewDocuments | undefined =
    active === null
      ? undefined
      : {
          activeId: active.path,
          items: notes.map((note) => ({ id: note.path, name: note.title })),
          onSelect: (id) => {
            const target = notes.find((note) => note.path === id);

            if (target !== undefined) {
              onOpen(target);
            }
          },
        };

  /**
   * 正文里的索引路径：渲染层把 `study/…/xxx.md` 反引号路径转成内部链接，
   * 按文件路径在当前可见列表里命中后走现有的 `onOpen`；未命中不动作。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () => ({
      onOpen: (target) => {
        const targetNote = notes.find((note) => note.path === target);

        if (targetNote !== undefined) {
          onOpen(targetNote);
        }
      },
    }),
    [notes, onOpen],
  );

  return (
    <MarkdownPreviewModal
      /*
       * 学习笔记没有坞窗后备：正文只由本页按 `study/` 路径取，收进程序坞恢复时读不到，
       * 所以这里不给「收起到程序坞」，不给一颗点进去就是空壳的按钮
       */
      dockable={false}
      documents={documents}
      loading={loading}
      markdown={body ?? ''}
      noteLink={noteLink}
      onClose={onClose}
      onNext={onNext}
      onPrevious={onPrevious}
      onRefresh={onRefresh}
      opened={opened}
      position={position}
      relativePath={active?.path}
      storageScope={STUDY_STORAGE_SCOPE}
      title={active?.title ?? ''}
    />
  );
};

export default NotePreviewModal;
