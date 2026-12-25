/**
 * 页面这一侧把当前正文与操作能力登记给程序坞窗口。
 * 页面弹窗收起只是隐藏（见 `onMinimize`），所以这里读到的仍是同一份正文与回调。
 */

import { useMemo } from 'react';
import type { ComponentType } from 'react';

import type { AirdropTarget } from '@/contracts/files';

import { useProvideMarkdownDockActions } from '../DockActions/hooks/useProvideMarkdownDockActions';
import type {
  MarkdownDockActions,
  MarkdownEditorProps,
  MarkdownPreviewDockReference,
  MarkdownPreviewDocuments,
  MarkdownPreviewMastered,
  MarkdownPreviewNoteLink,
  MarkdownSave,
  MarkdownPreviewRemove,
} from '../types';
import type { MarkdownPreviewFilter } from '../types/filter';

type UseDockPreviewActionsOptions = {
  /** 程序坞描述 id；程序坞窗口自己不登记 */
  id: string | undefined;
  title: string;
  markdown: string;
  loading?: boolean;
  position?: { index: number; total: number };
  relativePath?: string;
  onClose: () => void;
  onPrevious?: (() => void) | null;
  onNext?: (() => void) | null;
  onRefresh?: (() => Promise<void> | void) | null;
  onSave?: MarkdownSave;
  Editor?: ComponentType<MarkdownEditorProps>;
  filter?: MarkdownPreviewFilter;
  documents?: MarkdownPreviewDocuments;
  mastered?: MarkdownPreviewMastered;
  noteLink?: MarkdownPreviewNoteLink;
  reference?: MarkdownPreviewDockReference;
  remove?: MarkdownPreviewRemove;
  storageScope: string;
  airdrop?: AirdropTarget;
};

export const useDockPreviewActions = ({
  Editor,
  airdrop,
  documents,
  filter,
  id,
  loading,
  markdown,
  mastered,
  noteLink,
  onClose,
  onNext,
  onPrevious,
  onRefresh,
  onSave,
  position,
  relativePath,
  reference,
  remove,
  storageScope,
  title,
}: UseDockPreviewActionsOptions): void => {
  const positionIndex = position?.index;
  const positionTotal = position?.total;

  const actions = useMemo<MarkdownDockActions>(
    () => ({
      Editor,
      airdrop,
      documents,
      filter,
      loading,
      markdown,
      mastered,
      onClose,
      onNext,
      onPrevious,
      onRefresh,
      onSave,
      position:
        positionIndex === undefined || positionTotal === undefined
          ? undefined
          : { index: positionIndex, total: positionTotal },
      relativePath,
      remove,
      noteLink,
      reference,
      storageScope,
      title,
    }),
    [
      Editor,
      airdrop,
      documents,
      filter,
      loading,
      markdown,
      mastered,
      onClose,
      onNext,
      onPrevious,
      onRefresh,
      onSave,
      positionIndex,
      positionTotal,
      relativePath,
      remove,
      noteLink,
      reference,
      storageScope,
      title,
    ],
  );

  useProvideMarkdownDockActions(id, actions);
};
