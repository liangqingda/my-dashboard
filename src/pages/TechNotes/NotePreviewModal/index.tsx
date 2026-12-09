/** 技术笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewMastered,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import { isLocalCapable } from '@/utils/app-mode';
import type { TechRecord } from '@/utils/tech-notes';

import {
  NOTES_STORAGE_SCOPE,
  TECH_MASTERED_HINTS,
  TECH_MASTER_CONFIRM,
  TECH_RESTORE_CONFIRM,
} from '../constants';
import type { UseNoteMasteryResult } from '../hooks/useActiveNote';

type NotePreviewModalProps = {
  active: TechRecord | null;
  body: string | null;
  loading: boolean;
  /** 标熟状态与动作：勾选框、确认层都走它 */
  mastery: UseNoteMasteryResult;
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
  mastery,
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
   * 正文双链：与文件列表同一份可见记录，按记录 id 命中后换篇打开。
   * 未命中不动作——可见范围之外的记录不在这份列表里。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () => ({
      onOpen: (target) => {
        const targetRecord = notes.find((record) => record.id === target);

        if (targetRecord !== undefined) {
          onOpen(targetRecord);
        }
      },
    }),
    [notes, onOpen],
  );

  /**
   * 标熟勾选框：技术笔记没有归档目录，勾起来只改 learn-tech 记录里的标记，
   * 所以不关弹窗、不换篇，原地变一下状态就够了。
   * 静态托管没有本机接口，读不到也不该假装能写：那时整块不给。
   */
  const mastered: MarkdownPreviewMastered | undefined = (() => {
    if (active === null || !isLocalCapable()) {
      return undefined;
    }

    return {
      checked: active.mastered,
      // 收坞走的是关闭页面弹窗：这扇整体卸载，确认层由坞窗后备状态自己画
      confirming: mastery.confirming,
      dialog: {
        ...(active.mastered ? TECH_RESTORE_CONFIRM : TECH_MASTER_CONFIRM),
      },
      disabled: mastery.mastering,
      hint: active.mastered
        ? TECH_MASTERED_HINTS.done
        : TECH_MASTERED_HINTS.pending,
      mastering: mastery.mastering,
      onCancel: mastery.cancel,
      onConfirm: () => {
        void mastery.confirm();
      },
      onRequest: mastery.request,
    };
  })();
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
      mastered={mastered}
      noteLink={noteLink}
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
