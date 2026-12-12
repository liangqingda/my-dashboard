/** 公考的只读预览窗：把页面数据与公共 Markdown 预览弹窗的 props 拼起来。 */

import { useMemo } from 'react';

import type { FreeModalBack } from '@/components/modals/FreeModal/types';
import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';

import { NOTES_STORAGE_SCOPE } from '../constants';
import { usePreviewFilter } from '../hooks/usePreviewFilter';
import type { GovJobItem } from '../types';
import { GOV_JOB_SECTION_FOCUS } from '../utils/section-focus';

type NotePreviewModalProps = {
  active: GovJobItem | null;
  body: string | null;
  loading: boolean;
  /** 页面看得见的那份条目：文件列表与翻篇都用这一份顺序 */
  items: GovJobItem[];
  onClose: () => void;
  onNext: (() => void) | null;
  /** 文件列表点选另一条：与列表点选走同一条路 */
  onOpen: (name: string) => void;
  /** 正文双链点开另一条：叠到引用层打开；不传就与 `onOpen` 同一条路 */
  onOpenNote?: (name: string) => void;
  onPrevious: (() => void) | null;
  /** 重取当前这一篇的正文 */
  onRefresh: () => Promise<void>;
  opened: boolean;
  position: { index: number; total: number } | undefined;
  /** 叠层引用条目：不画文件列表与「只看错题」，header 带返回箭头并作为最上层弹窗让位底下那扇 */
  standalone?: boolean;
  /** header 最左的返回上一层动作：只有叠在主预览之上的引用层传 */
  back?: FreeModalBack;
};

/**
 * 页面只读：不给 `onSave` / `remove` / `mastered`，弹窗自然不出现编辑、删除与标熟入口；
 * 阅读、翻篇、文件列表、刷新、全屏与字号仍走公共组件那一套。
 *
 * 正文双链与英语 / 技术笔记同一套：叠一层引用窗，而不是把主预览换成另一篇——
 * 底下那一篇连同阅读位置都留着，返回箭头只收掉这一层。
 */
const NotePreviewModal = ({
  active,
  back,
  body,
  items,
  loading,
  onClose,
  onNext,
  onOpen,
  onOpenNote,
  onPrevious,
  onRefresh,
  opened,
  position,
  standalone = false,
}: NotePreviewModalProps) => {
  const documents: MarkdownPreviewDocuments | undefined =
    active === null || standalone
      ? undefined
      : {
          activeId: active.name,
          items: items.map((item) => ({ id: item.name, name: item.title })),
          onSelect: onOpen,
        };

  /** 正文筛选：关键词 + 只看错题 / 当前这篇的 `##` 小节，条件持久化、只作用于预览 */
  const filter = usePreviewFilter(body ?? '', active?.kind ?? 'note');

  /**
   * 正文双链：与文件列表同一份可见条目，按记录 id 命中后打开。
   * 未命中不动作——可见范围之外的记录不在这份列表里。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () => ({
      onOpen: (target) => {
        const targetItem = items.find((item) => item.id === target);

        if (targetItem !== undefined) {
          (onOpenNote ?? onOpen)(targetItem.name);
        }
      },
    }),
    [items, onOpen, onOpenNote],
  );

  return (
    <MarkdownPreviewModal
      back={back}
      dockable={!standalone}
      documents={documents}
      filter={filter}
      loading={loading}
      markdown={body ?? ''}
      noteLink={noteLink}
      onClose={onClose}
      onNext={onNext}
      onPrevious={onPrevious}
      onRefresh={onRefresh}
      opened={opened}
      position={position}
      relativePath={active?.name}
      sectionFocus={standalone ? undefined : GOV_JOB_SECTION_FOCUS}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.title ?? ''}
      topLayer={standalone}
    />
  );
};

export default NotePreviewModal;
