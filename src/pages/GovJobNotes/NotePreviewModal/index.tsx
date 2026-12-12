/** 公考的只读预览窗：把页面数据与公共 Markdown 预览弹窗的 props 拼起来。 */

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type { MarkdownPreviewDocuments } from '@/components/modals/MarkdownPreviewModal';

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
  onPrevious: (() => void) | null;
  /** 文件列表点选另一条：与列表点选走同一条路 */
  onOpen: (name: string) => void;
  /** 重取当前这一篇的正文 */
  onRefresh: () => Promise<void>;
  opened: boolean;
  position: { index: number; total: number } | undefined;
};

/**
 * 页面只读：不给 `onSave` / `remove` / `mastered`，弹窗自然不出现编辑、删除与标熟入口；
 * 阅读、翻篇、文件列表、刷新、全屏与字号仍走公共组件那一套。
 */
const NotePreviewModal = ({
  active,
  body,
  loading,
  items,
  onClose,
  onNext,
  onOpen,
  onPrevious,
  onRefresh,
  opened,
  position,
}: NotePreviewModalProps) => {
  const documents: MarkdownPreviewDocuments | undefined =
    active === null
      ? undefined
      : {
          activeId: active.name,
          items: items.map((item) => ({ id: item.name, name: item.title })),
          onSelect: onOpen,
        };

  /** 正文筛选：关键词 + 只看错题 / 当前这篇的 `##` 小节，条件持久化、只作用于预览 */
  const filter = usePreviewFilter(body ?? '', active?.kind ?? 'note');

  return (
    <MarkdownPreviewModal
      documents={documents}
      filter={filter}
      loading={loading}
      markdown={body ?? ''}
      onClose={onClose}
      onNext={onNext}
      onPrevious={onPrevious}
      onRefresh={onRefresh}
      opened={opened}
      position={position}
      relativePath={active?.name}
      sectionFocus={GOV_JOB_SECTION_FOCUS}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.title ?? ''}
    />
  );
};

export default NotePreviewModal;
