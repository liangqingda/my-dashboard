/**
 * 程序坞里的 Markdown 阅读窗：页面还在时复用页面登记的最新正文与操作能力，
 * 页面已经卸载时由窗口自己按快照恢复正文与同一套动作，header 与翻篇不会因为换页少一块。
 *
 * 两条路只差数据源：页面路径用登记的 `MarkdownDockActions`；后备路径按快照 `storageScope`
 * 分派到英语 / 技术方案 / 技术笔记 / 公考各自的后备 adapter——英语可读写，其余只读，
 * 四套仓库的身份口径不混用。
 */

import { useMemo } from 'react';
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
import { useMarkdownDockActions } from '@/components/modals/MarkdownPreviewModal/DockActions/hooks/useMarkdownDockActions';
import { isLocalCapable } from '@/utils/app-mode';
import {
  NOTES_STORAGE_SCOPE as TECH_NOTES_SCOPE,
  TECH_MASTERED_HINTS,
  TECH_MASTER_CONFIRM,
  TECH_RESTORE_CONFIRM,
} from '@/tech/records/constants';
import { isStudyScope, type StudyScope } from '@/utils/study-notes';

import NoteEditor from '@/pages/EnglishReviewNotes/NoteEditor';
import {
  NOTE_MASTERED_HINTS,
  NOTE_MASTER_CONFIRM,
  NOTE_RESTORE_CONFIRM,
} from '@/pages/EnglishReviewNotes/constants';
import { useNotePreviewFilter } from '@/pages/EnglishReviewNotes/hooks/useNotePreviewFilter';
import type { NoteDeleteMode } from '@/pages/EnglishReviewNotes/types';
import { createNoteRemove } from '@/pages/EnglishReviewNotes/utils/delete-note';
import { NOTE_SECTION_FOCUS } from '@/pages/EnglishReviewNotes/utils/section-focus';
import { NOTES_STORAGE_SCOPE as GOV_JOB_NOTES_SCOPE } from '@/pages/GovJobNotes/constants';
import { usePreviewFilter as useGovJobPreviewFilter } from '@/pages/GovJobNotes/hooks/usePreviewFilter';
import { GOV_JOB_SECTION_FOCUS } from '@/pages/GovJobNotes/utils/section-focus';

import type { DockEntry, DockWindowProps } from '../types';
import { airdropFromScope } from '../utils/dock-airdrop';

import { useDockEnglishMarkdownNote } from './hooks/useDockEnglishMarkdownNote';
import { useDockGovJobMarkdownNote } from './hooks/useDockGovJobMarkdownNote';
import { useDockStudyMarkdownNote } from './hooks/useDockStudyMarkdownNote';
import { useDockTechMarkdownNote } from './hooks/useDockTechMarkdownNote';
import MarkdownLiveBody from './MarkdownLiveBody';
import type { DockMarkdownNote } from './types';

/** 收窄到 Markdown 条目：kind 判别后快照才是这一份 */
type MarkdownEntry = Extract<DockEntry, { kind: 'markdown-preview' }>;

/**
 * 笔记已经不在仓库时的占位正文：快照不再存全文，取不到就是取不到，
 * 空正文会看起来像「这篇本来就是空的」，这里明确说明并给出出口。
 */
const MISSING_NOTE_MARKDOWN =
  '> 这篇笔记已经不在仓库里了，可以关闭这扇窗，或从程序坞移除它。';

/** 后备窗壳层入参：英语 / 技术 / 公考 adapter 归一后都能套这一份弹窗装配 */
type FallbackShellProps = {
  entry: MarkdownEntry;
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
}: FallbackShellProps) => {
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

/** 英语后备窗：可读写，保留编辑器 / 筛选 / 章节定位 / 删除 / 保存 / 刷新 */
const EnglishMarkdownFallbackBody = ({
  entry,
  initialMarkdown,
  initialRelativePath,
  initialTitle,
  onRequestClose,
}: {
  entry: MarkdownEntry;
  initialMarkdown?: string;
  initialRelativePath?: string;
  initialTitle?: string;
  onRequestClose: () => void;
}) => {
  const canWrite = isLocalCapable();
  const filter = useNotePreviewFilter();
  const title = initialTitle ?? entry.snapshot.title;
  const note = useDockEnglishMarkdownNote({ title });
  const noteReady = note.active !== null;
  const { mastery, remove: removeNote } = note;
  const mastered = note.active?.mastered === true;
  /** 这一篇有没有关联记录：没有就只删原文，确认层不给「删哪一边」的勾选 */
  const hasRecord = (note.active?.recordId ?? '') !== '';

  const remove = useMemo(
    () =>
      canWrite && noteReady
        ? createNoteRemove(async (mode: NoteDeleteMode) => {
            await removeNote(mode);
            onRequestClose();
          }, hasRecord)
        : undefined,
    [canWrite, hasRecord, noteReady, onRequestClose, removeNote],
  );

  /**
   * 归档：窗口自己那一份 `useActiveNote` 已经带齐勾选态、确认层与挪文件动作，
   * 这里只按页面同一套文案拼成预览弹窗要的形状（确认层由弹窗自己画）。
   * 挪成功后跟着关窗，与删除那条后备路径同一口径；失败留住确认层重试。
   */
  const masteryControl = useMemo<MarkdownPreviewMastered | undefined>(
    () =>
      canWrite && noteReady
        ? {
            checked: mastered,
            confirming: mastery.confirming,
            dialog: {
              ...(mastered ? NOTE_RESTORE_CONFIRM : NOTE_MASTER_CONFIRM),
              confirmLabel: mastered
                ? NOTE_RESTORE_CONFIRM.label
                : NOTE_MASTER_CONFIRM.label,
            },
            disabled: mastery.mastering,
            hint: mastered ? NOTE_MASTERED_HINTS.done : NOTE_MASTERED_HINTS.pending,
            mastering: mastery.mastering,
            onCancel: mastery.cancel,
            onConfirm: () => {
              void mastery.confirm().then((ok) => {
                if (ok) {
                  onRequestClose();
                }
              });
            },
            onRequest: mastery.request,
          }
        : undefined,
    [canWrite, mastered, mastery, noteReady, onRequestClose],
  );

  return (
    <FallbackMarkdownModal
      Editor={NoteEditor}
      entry={entry}
      filter={filter}
      initialMarkdown={initialMarkdown}
      initialRelativePath={initialRelativePath}
      mastered={masteryControl}
      note={note}
      onRefresh={canWrite && noteReady ? note.refresh : null}
      onRequestClose={onRequestClose}
      onSave={canWrite && noteReady ? note.save : undefined}
      remove={remove}
      sectionFocus={NOTE_SECTION_FOCUS}
    />
  );
};

/** 技术后备窗：除归档外只读；不挂保存 / 删除 / 筛选 / 编辑器 / 章节定位，刷新正文照常可用 */
const TechMarkdownFallbackBody = ({
  entry,
  initialMarkdown,
  initialRelativePath,
  initialTitle,
  onRequestClose,
}: {
  entry: MarkdownEntry;
  initialMarkdown?: string;
  initialRelativePath?: string;
  initialTitle?: string;
  onRequestClose: () => void;
}) => {
  const canWrite = isLocalCapable();
  const title = initialTitle ?? entry.snapshot.title;
  const note = useDockTechMarkdownNote({
    title,
    relativePath: entry.snapshot.relativePath,
  });
  const { mastery } = note;
  const mastered = note.active?.mastered === true;
  const noteReady = note.active !== null;

  /**
   * 归档：技术侧不挪文件，勾完原地变状态、窗不关；失败留住确认层重试。
   * 文案与页面弹窗同一套（`TECH_*`），确认层仍由预览弹窗自己画。
   */
  const masteryControl = useMemo<MarkdownPreviewMastered | undefined>(
    () =>
      canWrite && noteReady
        ? {
            checked: mastered,
            confirming: mastery.confirming,
            dialog: {
              ...(mastered ? TECH_RESTORE_CONFIRM : TECH_MASTER_CONFIRM),
            },
            disabled: mastery.mastering,
            hint: mastered
              ? TECH_MASTERED_HINTS.done
              : TECH_MASTERED_HINTS.pending,
            mastering: mastery.mastering,
            onCancel: mastery.cancel,
            onConfirm: () => {
              void mastery.confirm();
            },
            onRequest: mastery.request,
          }
        : undefined,
    [canWrite, mastered, mastery, noteReady],
  );

  return (
    <FallbackMarkdownModal
      entry={entry}
      initialMarkdown={initialMarkdown}
      initialRelativePath={initialRelativePath}
      mastered={masteryControl}
      note={note}
      onRefresh={note.active === null ? null : note.refresh}
      onRequestClose={onRequestClose}
    />
  );
};

/**
 * 技术笔记和英语语法讲解共用的只读后备窗。
 * 保留文件列表、刷新与内链引用栈；不挂编辑 / 保存 / 删除 / 归档 / 筛选 / 章节定位。
 */
const StudyMarkdownFallbackBody = ({
  scope,
  entry,
  initialMarkdown,
  initialRelativePath,
  initialTitle,
  onRequestClose,
}: {
  scope: StudyScope;
  entry: MarkdownEntry;
  initialMarkdown?: string;
  initialRelativePath?: string;
  initialTitle?: string;
  onRequestClose: () => void;
}) => {
  const note = useDockStudyMarkdownNote({
    scope,
    title: initialTitle ?? entry.snapshot.title,
    relativePath: entry.snapshot.relativePath,
  });

  return (
    <FallbackMarkdownModal
      entry={entry}
      initialMarkdown={initialMarkdown}
      initialRelativePath={initialRelativePath}
      note={note}
      onRefresh={note.active === null ? null : note.refresh}
      onRequestClose={onRequestClose}
    />
  );
};

/**
 * 公考后备窗：只读——正文、复习排期与掌握状态都由数据仓库自己的脚本写。
 * 保留文件列表、筛选、刷新与双链引用栈；不挂编辑 / 保存 / 删除 / 归档。
 */
const GovJobMarkdownFallbackBody = ({
  entry,
  initialMarkdown,
  initialRelativePath,
  initialTitle,
  onRequestClose,
}: {
  entry: MarkdownEntry;
  initialMarkdown?: string;
  initialRelativePath?: string;
  initialTitle?: string;
  onRequestClose: () => void;
}) => {
  const note = useDockGovJobMarkdownNote({
    title: initialTitle ?? entry.snapshot.title,
    relativePath: entry.snapshot.relativePath,
  });
  /* 筛选条件按这一篇正文现算：正文没回来时先按初始快照兜住，档位口径与页面同一份 */
  const filter = useGovJobPreviewFilter(
    note.content ?? initialMarkdown ?? '',
    note.active?.kind ?? 'note',
  );

  return (
    <FallbackMarkdownModal
      entry={entry}
      filter={filter}
      initialMarkdown={initialMarkdown}
      initialRelativePath={initialRelativePath}
      note={note}
      onRefresh={note.active === null ? null : note.refresh}
      onRequestClose={onRequestClose}
      sectionFocus={GOV_JOB_SECTION_FOCUS}
    />
  );
};

/** 后备路径按仓库分派：技术方案 / 技术笔记 / 公考都走各自只读的 adapter，其余按英语可读写 adapter */
const MarkdownFallbackBody = ({
  entry,
  ...rest
}: Parameters<typeof EnglishMarkdownFallbackBody>[0]) => {
  if (entry.snapshot.storageScope === TECH_NOTES_SCOPE) {
    return <TechMarkdownFallbackBody entry={entry} {...rest} />;
  }

  if (isStudyScope(entry.snapshot.storageScope)) {
    return <StudyMarkdownFallbackBody entry={entry} scope={entry.snapshot.storageScope} {...rest} />;
  }

  if (entry.snapshot.storageScope === GOV_JOB_NOTES_SCOPE) {
    return <GovJobMarkdownFallbackBody entry={entry} {...rest} />;
  }

  return <EnglishMarkdownFallbackBody entry={entry} {...rest} />;
};

const MarkdownWindowBody = ({
  entry,
  onRequestClose,
}: {
  entry: MarkdownEntry;
  onRequestClose: () => void;
}) => {
  const actions = useMarkdownDockActions(entry.id);

  if (actions?.live === true) {
    return (
      <MarkdownLiveBody
        actions={actions}
        entryId={entry.id}
        onRequestClose={onRequestClose}
      />
    );
  }

  return (
    <MarkdownFallbackBody
      entry={entry}
      initialMarkdown={actions?.markdown || undefined}
      initialRelativePath={actions?.relativePath || undefined}
      initialTitle={actions?.title || undefined}
      onRequestClose={onRequestClose}
    />
  );
};

const MarkdownWindow = ({ entry, onRequestClose }: DockWindowProps) =>
  entry.kind === 'markdown-preview' ? (
    <MarkdownWindowBody
      entry={entry}
      onRequestClose={onRequestClose}
    />
  ) : null;

export default MarkdownWindow;
