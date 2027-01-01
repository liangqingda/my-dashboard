/** 学习笔记的预览窗：把页面数据与弹窗 props 的拼装从页面主体里拆出来。 */

import { useMemo } from 'react';

import MarkdownPreviewModal, {
  createNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';
import type { FreeModalBack } from '@/components/modals/FreeModal/types';
import { usePreviewKeywordFilter } from '@/hooks/usePreviewKeywordFilter';
import type { StudyRecord, StudyScope } from '@/utils/study-notes';

import { PREVIEW_FILTER_PLACEHOLDER } from '../constants';

type NotePreviewModalProps = {
  scope: StudyScope;
  active: StudyRecord | null;
  body: string | null;
  loading: boolean;
  /** 当前篇所在分类 / 文件夹里的笔记：文件列表、翻篇与计数都按这一份走 */
  notes: StudyRecord[];
  /** 双链的可命中范围：页面持有的全部学习笔记（筛掉的也要能点开），不传就与 `notes` 同一份 */
  linkNotes?: StudyRecord[];
  onClose: () => void;
  onNext: (() => void) | null;
  onOpen: (record: StudyRecord) => void;
  /** 正文索引路径点开另一篇：叠到引用层打开；不传就与 `onOpen` 同一条路 */
  onOpenNote?: (record: StudyRecord) => void;
  onPrevious: (() => void) | null;
  /** 重取当前这一篇的正文：刷新只重读一次盘，不写库 */
  onRefresh: () => Promise<void>;
  opened: boolean;
  position: { index: number; total: number } | undefined;
  /** 叠层引用笔记：不画文件列表，header 带返回箭头并作为最上层弹窗让位底下那扇 */
  standalone?: boolean;
  /** header 最左的返回上一层动作：只有叠在主预览之上的引用层传 */
  back?: FreeModalBack;
  /** 这一篇所在的层级键链（不含根）：收进置物架后，置物架页的段头靠它直达那一层 */
  trailKeys?: readonly string[];
};

const NotePreviewModal = ({
  scope,
  active,
  body,
  loading,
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
  /** 文件列表（header 的列表图标）：只列当前篇所在分类 / 文件夹里的笔记，点过去仍走页面的 `onOpen` */
  const documents: MarkdownPreviewDocuments | undefined =
    active === null || standalone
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
   * 正文里的索引链接：渲染层把 `[标题](study/…/xxx.md)` 相对路径转成内部链接，按文件路径在
   * **全部学习笔记**里命中后打开（列表筛选只决定展示哪些行，指向被筛掉那篇的路径照样要能点开）。
   * 主预览传 `onOpenNote` 时叠一层引用层（与其它笔记页同一口径），不传就直接换篇；
   * 真正找不到这一篇才不动作。
   */
  const noteLink = useMemo<MarkdownPreviewNoteLink>(
    () =>
      createNoteLink(
        linkNotes,
        (note) => note.path,
        (note) => (onOpenNote ?? onOpen)(note),
      ),
    [linkNotes, onOpen, onOpenNote],
  );

  /**
   * 预览态正文的筛选：只按关键词，条件按来源（技术笔记 / 英语语法）各记一套，
   * 与页面弹窗、置物架后备窗共用同一份词。
   */
  const filter = usePreviewKeywordFilter({
    placeholder: PREVIEW_FILTER_PLACEHOLDER,
    scope,
  });

  return (
    <MarkdownPreviewModal
      airdrop={
        active
          ? {
              name: active.path,
              source: active.path.startsWith('grammar/') ? 'english-grammar' : 'tech',
            }
          : undefined
      }

      back={back}

      /* 收架由页面弹窗自己收（与另外三个笔记页同一档）；叠在主预览上的引用层再收一层没有意义 */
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
      relativePath={active?.path}
      shelvable={!standalone}
      storageScope={scope}
      title={active?.title ?? ''}
      topLayer={standalone}
      trailKeys={trailKeys}
    />
  );
};

export default NotePreviewModal;
