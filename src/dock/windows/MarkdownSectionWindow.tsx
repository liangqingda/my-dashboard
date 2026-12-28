/**
 * 程序坞里的 Markdown 子区块预览窗。
 *
 * 快照只留区块定位：后备路径先按 `storageScope` 分派到英语 / 技术 / 公考各自的 adapter 取回整篇，
 * 再用与页面同一套纯解析函数切出这一段、重算前后切换范围。正文与动作不进快照，
 * 页面卸载、刷新之后照样能定位回同一段。
 */

import { useEffect, useMemo, useState } from 'react';

import SectionPreview from '@/components/modals/MarkdownPreviewModal/SectionPreview';
import {
  ANCHOR_NAV_SCOPES,
  DEFAULT_ANCHOR_NAV_SCOPE,
  DEFAULT_DETAILS_NAV_SCOPE,
  DETAILS_NAV_SCOPES,
  sectionReadMemoryScope,
} from '@/components/modals/MarkdownPreviewModal/constants';
import type {
  AnchorNavScope,
  DetailsNavScope,
  MarkdownPreviewSection,
  MarkdownPreviewSectionFocus,
} from '@/components/modals/MarkdownPreviewModal/types';
import {
  collectAnchorBlocks,
  listAnchorBlockPeers,
} from '@/components/modals/MarkdownPreviewModal/utils/anchor-blocks';
import {
  collectDetailBlocks,
  listDetailBlockPeers,
} from '@/components/modals/MarkdownPreviewModal/utils/details-blocks';
import type { FreeModalDock } from '@/components/modals/FreeModal/types';
import { NOTES_STORAGE_SCOPE as TECH_NOTES_SCOPE } from '@/tech/records/constants';
import { isStudyScope, type StudyScope } from '@/utils/study-notes';

import { NOTE_SECTION_FOCUS } from '@/pages/EnglishReviewNotes/utils/section-focus';
import { NOTES_STORAGE_SCOPE as GOV_JOB_NOTES_SCOPE } from '@/pages/GovJobNotes/constants';
import { GOV_JOB_SECTION_FOCUS } from '@/pages/GovJobNotes/utils/section-focus';

import { useDockOptional } from '../hooks/useDock';
import type { DockWindowProps } from '../types';
import { isSameDockedNote, markdownDockDraft } from '../utils/dock-content';

import { useDockEnglishMarkdownNote } from './hooks/useDockEnglishMarkdownNote';
import { useDockGovJobMarkdownNote } from './hooks/useDockGovJobMarkdownNote';
import { useDockStudyMarkdownNote } from './hooks/useDockStudyMarkdownNote';
import { useDockTechMarkdownNote } from './hooks/useDockTechMarkdownNote';
import type { DockMarkdownNote } from './types';

/** 解析后能交给子预览的一段：区块列表、当前下标与可切换范围 */
type ResolvedSection = {
  sections: MarkdownPreviewSection[];
  index: number;
  peers: readonly number[];
};

/** 快照口径落回枚举：存储值被改坏时按各入口默认口径 */
const resolveAnchorScope = (scope: string): AnchorNavScope =>
  ANCHOR_NAV_SCOPES.includes(scope as AnchorNavScope)
    ? (scope as AnchorNavScope)
    : DEFAULT_ANCHOR_NAV_SCOPE;

const resolveDetailsScope = (scope: string): DetailsNavScope =>
  DETAILS_NAV_SCOPES.includes(scope as DetailsNavScope)
    ? (scope as DetailsNavScope)
    : DEFAULT_DETAILS_NAV_SCOPE;

const MarkdownSectionWindow = ({ entry, onRequestClose }: DockWindowProps) => {
  if (entry.kind !== 'markdown-section') {
    return null;
  }

  return (
    <MarkdownSectionWindowBody
      entry={entry}
      onRequestClose={onRequestClose}
    />
  );
};

type BodyProps = {
  entry: Extract<DockWindowProps['entry'], { kind: 'markdown-section' }>;
  onRequestClose: () => void;
};

/** 子区块窗共享装配：吃归一后的整篇阅读状态，章节定位槽位由两侧 body 传入 */
const SectionBodyShared = ({
  entry,
  note,
  sectionFocus,
  onRequestClose,
}: BodyProps & {
  note: DockMarkdownNote;
  sectionFocus?: MarkdownPreviewSectionFocus;
}) => {
  const { snapshot } = entry;
  /**
   * 用户在可切换列表里挑中的那一段：记的是**区块 key**，不是下标——
   * 刷新（重读这一篇）后区块重新解析，同一个 key 可能换了位置，记下标会读到隔壁那一块。
   */
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const dockContext = useDockOptional();
  /** 坞里同一篇的整篇预览（同页面标识 + 同笔记名）：有它就切过去，没有就现收一条 */
  const parentNote = dockContext?.entries.find((item) =>
    isSameDockedNote(item, {
      storageScope: snapshot.storageScope,
      title: snapshot.noteTitle,
    }),
  );

  /**
   * 返回整篇预览：坞里收着这一篇就切到那一扇；没收着就按同一份快照现收一条整篇再切过去——
   * 子区块只是这一篇里的一段，返回的落点该是整篇，而不是「什么都没有」。
   * 「会替你收一条」写在按钮的 tooltip 里（`backHint`），不另外弹通知。
   * 收录被拒时退回收回这一窗，提示由 `collect` 自己发。
   */
  const backToNote = () => {
    if (dockContext === null) {
      onRequestClose();
      return;
    }

    if (parentNote !== undefined) {
      dockContext.restore(parentNote.id);
      return;
    }

    const draft = markdownDockDraft({
      /* 老快照没有相对路径：用窗里解析出来的这一篇补上，条目 id 才和页面收的对得上 */
      relativePath: snapshot.relativePath ?? note.relativePath,
      storageScope: snapshot.storageScope,
      title: snapshot.noteTitle,
    });

    if (dockContext.collect(draft)) {
      dockContext.restore(draft.id);
      return;
    }

    onRequestClose();
  };

  const resolved = useMemo<ResolvedSection | null>(() => {
    const markdown = note.content ?? '';

    if (snapshot.variant === 'anchor') {
      const blocks = collectAnchorBlocks(markdown);
      const found = blocks.findIndex((block) => block.anchor === snapshot.blockKey);

      if (found < 0) {
        return null;
      }

      return {
        sections: blocks,
        index: found,
        peers: listAnchorBlockPeers(
          blocks,
          snapshot.blockKey,
          resolveAnchorScope(snapshot.scope),
        ),
      };
    }

    const blocks = collectDetailBlocks(markdown);
    const found = blocks.findIndex((block) => block.key === snapshot.blockKey);

    if (found < 0) {
      return null;
    }

    return {
      sections: blocks,
      index: found,
      peers: listDetailBlockPeers(blocks, found, resolveDetailsScope(snapshot.scope)),
    };
  }, [note.content, snapshot.variant, snapshot.blockKey, snapshot.scope]);

  const resolvedIndex = resolved?.index ?? null;
  /** 挑中的 key 在新解析结果里的位置；解析结果变了仍按 key 找回同一段，找不到才回到当前段 */
  const pickedIndex =
    pickedKey === null || resolved === null
      ? -1
      : resolved.sections.findIndex((section) => section.key === pickedKey);
  const index = pickedIndex >= 0 ? pickedIndex : resolvedIndex;

  /** 正文取到却定位不到这一段（笔记被删 / 区块被改掉）：不留一扇空窗，收回程序坞 */
  useEffect(() => {
    if (!note.loading && note.content !== null && resolved === null) {
      onRequestClose();
    }
  }, [note.loading, note.content, resolved, onRequestClose]);

  const dock: FreeModalDock = {
    id: entry.id,
    surfaceId: entry.id,
    kind: 'markdown-section',
    origin: 'dock',
    snapshot: entry.snapshot,
    title: entry.title,
  };

  return (
    <SectionPreview
      backHint={`返回整篇预览：${snapshot.noteTitle}（坞里没有将会收入并打开）`}
      dock={dock}
      dockId={entry.id}
      dockOrigin="dock"
      documents={note.documents}
      index={index}
      memoryScope={sectionReadMemoryScope(
        snapshot.storageScope,
        snapshot.noteTitle,
      )}
      onBack={backToNote}
      onClose={onRequestClose}
      onIndexChange={(next) =>
        setPickedKey(resolved?.sections[next]?.key ?? null)
      }
      /* 刷新刷的是这一段所属的那篇笔记：后备 adapter 重读整篇，再按区块 key 切回这一段 */
      onRefresh={note.active === null ? null : note.refresh}
      peers={resolved?.peers ?? []}
      sectionFocus={sectionFocus}
      sections={resolved?.sections ?? []}
      storageScope={snapshot.storageScope}
      variant={snapshot.variant}
    />
  );
};

/** 英语子区块窗：带章节定位 */
const EnglishSectionBody = ({ entry, onRequestClose }: BodyProps) => {
  const note = useDockEnglishMarkdownNote({ title: entry.snapshot.noteTitle });

  return (
    <SectionBodyShared
      entry={entry}
      note={note}
      onRequestClose={onRequestClose}
      sectionFocus={NOTE_SECTION_FOCUS}
    />
  );
};

/** 技术子区块窗：只读，不带章节定位 */
const TechSectionBody = ({ entry, onRequestClose }: BodyProps) => {
  const { snapshot } = entry;
  const note = useDockTechMarkdownNote({
    title: snapshot.noteTitle,
    relativePath: snapshot.relativePath,
  });

  return <SectionBodyShared entry={entry} note={note} onRequestClose={onRequestClose} />;
};

/** 公考子区块窗：只读，带「只看错题」 */
const GovJobSectionBody = ({ entry, onRequestClose }: BodyProps) => {
  const { snapshot } = entry;
  const note = useDockGovJobMarkdownNote({
    title: snapshot.noteTitle,
    relativePath: snapshot.relativePath,
  });

  return (
    <SectionBodyShared
      entry={entry}
      note={note}
      onRequestClose={onRequestClose}
      sectionFocus={GOV_JOB_SECTION_FOCUS}
    />
  );
};

/** 学习笔记子区块窗：只读，保留文件列表、刷新与内链，不带编辑 / 归档 / 章节定位 */
const StudySectionBody = ({ entry, onRequestClose }: BodyProps) => {
  const { snapshot } = entry;
  const note = useDockStudyMarkdownNote({
    scope: snapshot.storageScope as StudyScope,
    title: snapshot.noteTitle,
    relativePath: snapshot.relativePath,
  });

  return <SectionBodyShared entry={entry} note={note} onRequestClose={onRequestClose} />;
};

/** 后备路径按仓库分派 */
const MarkdownSectionWindowBody = ({ entry, ...rest }: BodyProps) => {
  if (entry.snapshot.storageScope === TECH_NOTES_SCOPE) {
    return <TechSectionBody entry={entry} {...rest} />;
  }

  if (isStudyScope(entry.snapshot.storageScope)) {
    return <StudySectionBody entry={entry} {...rest} />;
  }

  if (entry.snapshot.storageScope === GOV_JOB_NOTES_SCOPE) {
    return <GovJobSectionBody entry={entry} {...rest} />;
  }

  return <EnglishSectionBody entry={entry} {...rest} />;
};

export default MarkdownSectionWindow;
