/** 公考的只读预览窗：把页面数据与公共 Markdown 预览弹窗的 props 拼起来。 */

import { useMemo } from 'react';

import type { FreeModalBack } from '@/components/modals/FreeModal/types';
import MarkdownPreviewModal, {
  createNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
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
  /** 当前篇所在分类 / 文件夹里的条目：文件列表、翻篇与计数都按这一份走 */
  items: GovJobItem[];
  /** 双链的可命中范围：页面持有的全部条目（筛掉的也要能点开），不传就与 `items` 同一份 */
  linkItems?: GovJobItem[];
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
  /** 这一篇所在的层级键链（不含根）：收进置物架后，置物架页的段头靠它直达那一层 */
  trailKeys?: readonly string[];
};

/**
 * 页面只读：不给 `onSave` / `remove` / `mastered`，弹窗自然不出现编辑、删除与归档入口；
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
  linkItems = items,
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
  trailKeys,
}: NotePreviewModalProps) => {
  /** 文件列表（header 的列表图标）：只列当前篇所在分类 / 文件夹里的条目，不跨分类铺开 */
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
   * 正文双链：按记录 id 在**全部条目**里命中（筛选只决定展示哪些行，指向被筛掉那条的双链
   * 照样要能打开），真正找不到这一条才不动作。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () =>
      createNoteLink(
        linkItems,
        (item) => item.id,
        (item) => (onOpenNote ?? onOpen)(item.name),
      ),
    [linkItems, onOpen, onOpenNote],
  );

  return (
    <MarkdownPreviewModal
      airdrop={active ? { name: active.name, source: 'gov-job' } : undefined}
      back={back}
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
      shelvable={!standalone}
      storageScope={NOTES_STORAGE_SCOPE}
      title={active?.title ?? ''}
      topLayer={standalone}
      trailKeys={trailKeys}
    />
  );
};

export default NotePreviewModal;
