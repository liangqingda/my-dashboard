/** 技术笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal, {
  createNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewMastered,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { FreeModalBack } from '@/components/modals/FreeModal/types';
import { usePreviewKeywordFilter } from '@/hooks/usePreviewKeywordFilter';
import { isLocalCapable } from '@/utils/app-mode';
import type { TechRecord } from '@/utils/tech-notes';

import {
  NOTES_STORAGE_SCOPE,
  PREVIEW_FILTER_PLACEHOLDER,
  TECH_MASTERED_HINTS,
  TECH_MASTER_CONFIRM,
  TECH_RESTORE_CONFIRM,
} from '../constants';
import type { UseNoteMasteryResult } from '../hooks/useActiveNote';

type NotePreviewModalProps = {
  active: TechRecord | null;
  body: string | null;
  loading: boolean;
  /** 归档状态与动作：勾选框、确认层都走它；引用层不归档，不传 */
  mastery?: UseNoteMasteryResult;
  /** 当前篇所在的分类 / 文件夹里的记录：文件列表、翻篇与计数都按这一份走 */
  notes: TechRecord[];
  /** 双链的可命中范围：页面持有的全部记录（筛掉的也要能点开），不传就与 `notes` 同一份 */
  linkNotes?: TechRecord[];
  onClose: () => void;
  onNext: (() => void) | null;
  /** 文件列表点选另一篇：与列表行点选走同一条路，换篇打开主预览 */
  onOpen: (record: TechRecord) => void;
  /** 正文双链点开另一篇：叠到引用层打开；不传就与 `onOpen` 同一条路 */
  onOpenNote?: (record: TechRecord) => void;
  onPrevious: (() => void) | null;
  /** 重取当前这一篇的正文：刷新只重读一次盘，不写库 */
  onRefresh: () => Promise<void>;
  opened: boolean;
  position: { index: number; total: number } | undefined;
  /** 叠层引用笔记：不画文件列表 / 归档，header 带返回箭头并作为最上层弹窗让位底下那扇 */
  standalone?: boolean;
  /** header 最左的返回上一层动作：只有叠在主预览之上的引用层传 */
  back?: FreeModalBack;
  /** 这一篇所在的层级键链（不含根）：收进置物架后，置物架页的段头靠它直达那一层 */
  trailKeys?: readonly string[];
};

const NotePreviewModal = ({
  active,
  body,
  loading,
  mastery,
  notes,
  linkNotes = notes,
  onClose,
  onNext,
  onOpen,
  onOpenNote,
  onPrevious,
  onRefresh,
  opened,
  position,
  standalone = false,
  back,
  trailKeys,
}: NotePreviewModalProps) => {
  /**
   * 正文双链：按记录 id 在**全部记录**里命中（列表筛选只决定展示哪些行，指向被筛掉那条的双链
   * 照样要能打开），交引用层打开；真正找不到这一条才不动作。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () =>
      createNoteLink(
        linkNotes,
        (record) => record.id,
        (record) => (onOpenNote ?? onOpen)(record),
      ),
    [linkNotes, onOpen, onOpenNote],
  );

  /**
   * 归档勾选框：技术笔记没有归档目录，勾起来只改 learn-tech 记录里的标记，
   * 所以不关弹窗、不换篇，原地变一下状态就够了。
   * 静态托管没有本机接口，读不到也不该假装能写：那时整块不给。
   */
  const mastered: MarkdownPreviewMastered | undefined = (() => {
    if (active === null || standalone || !isLocalCapable() || mastery === undefined) {
      return undefined;
    }

    return {
      checked: active.mastered,
      // 收架走的是关闭页面弹窗：这扇整体卸载，确认层由架窗后备状态自己画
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
   * 文件列表（header 的列表图标）：只列当前篇所在分类 / 文件夹里的记录，不跨分类铺开。
   * 点过去仍走页面的 `onOpen`，与列表点选同一条路。
   */
  const documents: MarkdownPreviewDocuments | undefined =
    active === null || standalone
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

  /**
   * 预览态正文的筛选：只按关键词，条件按技术笔记这一套页面标识记一份，
   * 与页面弹窗、置物架后备窗共用同一份词。
   */
  const filter = usePreviewKeywordFilter({
    placeholder: PREVIEW_FILTER_PLACEHOLDER,
    scope: NOTES_STORAGE_SCOPE,
  });

  return (
    <MarkdownPreviewModal
      airdrop={active ? { name: active.note, source: 'tech' } : undefined}
      back={back}
      documents={documents}
      filter={filter}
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
      shelvable={!standalone}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.title ?? ''}
      topLayer={standalone}
      trailKeys={trailKeys}
    />
  );
};

export default NotePreviewModal;
