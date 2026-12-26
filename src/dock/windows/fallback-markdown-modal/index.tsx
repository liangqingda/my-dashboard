/**
 * 程序坞 Markdown 后备窗的共享壳层：只吃归一后的阅读状态。
 *
 * 写槽位（编辑器 / 归档 / 删除 / 保存 / 筛选 / 章节定位）由调用它的后备 body
 * 各自装好再传进来——壳层不认识「英语可读写、公考只读」这些仓库身份。
 */

import type { ComponentType } from 'react';

import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type {
  MarkdownEditorProps,
  MarkdownPreviewFilter,
  MarkdownPreviewMastered,
  MarkdownPreviewRemove,
  MarkdownPreviewSectionFocus,
  MarkdownSave,
} from '@/components/modals/MarkdownPreviewModal';
import { airdropFromScope } from '@/dock/utils/dock-airdrop';
import type { DockEntry } from '@/dock/types';
import type { DockMarkdownNote } from '@/dock/windows/types';

/** 收窄到 Markdown 条目：kind 判别后快照才是这一份 */
export type MarkdownFallbackEntry = Extract<
  DockEntry,
  { kind: 'markdown-preview' }
>;

/**
 * 笔记已经不在仓库时的占位正文：快照不再存全文，取不到就是取不到，
 * 空正文会看起来像「这篇本来就是空的」，这里明确说明并给出出口。
 */
const MISSING_NOTE_MARKDOWN =
  '> 这篇笔记已经不在仓库里了，可以关闭这扇窗，或从程序坞移除它。';

/** 后备窗壳层入参：英语 / 技术 / 公考 adapter 归一后都能套这一份弹窗装配 */
export type FallbackMarkdownModalProps = {
  entry: MarkdownFallbackEntry;
  note: DockMarkdownNote;
  initialMarkdown?: string;
  initialRelativePath?: string;
  filter?: MarkdownPreviewFilter;
  sectionFocus?: MarkdownPreviewSectionFocus;
  Editor?: ComponentType<MarkdownEditorProps>;
  mastered?: MarkdownPreviewMastered;
  remove?: MarkdownPreviewRemove;
  onSave?: MarkdownSave;
  onRefresh?: (() => Promise<void> | void) | null;
  onRequestClose: () => void;
};

/** 后备窗共享弹窗：只吃归一后的阅读状态，写槽位由两侧 body 各自装好再传进来 */
const FallbackMarkdownModal = ({
  entry,
  note,
  initialMarkdown,
  initialRelativePath,
  filter,
  sectionFocus,
  Editor,
  mastered,
  remove,
  onSave,
  onRefresh,
  onRequestClose,
}: FallbackMarkdownModalProps) => {
  /*
   * 正文取不到时的说明按原因分开：读失败说读失败，仓库里确实没有才说没有——
   * 两种空态混成一句，用户会以为笔记被删了。
   * 索引 / 正文还在取时不出「已不在仓库」：索引没到位前「匹配不到」只是暂时的，
   * 那一下由弹窗的加载遮罩兜住，不能提前铺成删除空态。
   */
  const unavailableMarkdown = note.error
    ? `> 读取笔记失败：${note.error}`
    : MISSING_NOTE_MARKDOWN;
  const fallbackMarkdown =
    note.loading && note.content === null
      ? ''
      : note.content ?? initialMarkdown ?? unavailableMarkdown;

  /*
   * 隔空投送目标：新收的条目直接带在快照里；换这次改动之前收的小窗没有这一项，
   * 就按页面标识 + 相对路径推回来（`tech-study` 那种两种来源共用一个标识的，
   * 再按 `grammar/` 前缀分开）——不让老条目变成一颗按钮都没有的半残窗。
   */
  const airdrop =
    entry.snapshot.airdrop ??
    airdropFromScope(
      entry.snapshot.storageScope,
      entry.snapshot.relativePath ?? initialRelativePath,
    );

  return (
    <MarkdownPreviewModal
      Editor={Editor}
      airdrop={airdrop}
      back={note.back}
      dockId={entry.id}
      dockOrigin="dock"
      documents={note.documents}
      filter={filter}
      loading={note.loading}
      markdown={fallbackMarkdown}
      mastered={mastered}
      noteLink={note.noteLink}
      onClose={onRequestClose}
      onNext={note.onNext}
      onPrevious={note.onPrevious}
      onRefresh={onRefresh ?? null}
      onSave={onSave}
      opened
      position={note.position}
      relativePath={note.relativePath ?? initialRelativePath ?? entry.snapshot.relativePath}
      remove={remove}
      sectionFocus={sectionFocus}
      storageScope={entry.snapshot.storageScope}
      title={note.title}
    />
  );
};

export default FallbackMarkdownModal;
