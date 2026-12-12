/**
 * 笔记类页面的展示形式：分列看板 ⇄ 表格平铺。
 *
 * 选中的形态按页面各记一份（存储键由调用方给），已经挂载过的形态留在 `mounted` 里，
 * 切回去只切显隐，不把整棵列表拆掉重建。英语笔记页与公考页共用这一份。
 */

import { useState } from 'react';

import { useStoredState } from '@/hooks/useStoredState';
import { createChoiceCodec } from '@/utils/local-storage';

/** 展示形式：分列看板 / 表格平铺 */
export type NotesViewMode = 'board' | 'table';

/** 展示形式 hook 暴露的状态与动作 */
export type UseNotesViewModeResult = {
  view: NotesViewMode;
  isBoardView: boolean;
  /** 已经挂载过的展示形式：切过的都留着，来回切只切显隐 */
  mounted: Record<NotesViewMode, boolean>;
  toggle: () => void;
};

/** 形态的编解码：只认 board / table，写坏的存储值回落分列看板 */
const VIEW_MODE_CODEC = createChoiceCodec<NotesViewMode>(
  ['board', 'table'],
  'board',
);

/** `storageKey` 由调用方按页面给出（拼法见 `@/utils/page-storage`） */
export const useNotesViewMode = (storageKey: string): UseNotesViewModeResult => {
  const [view, setView] = useStoredState(storageKey, VIEW_MODE_CODEC);
  const [mounted, setMounted] = useState<Record<NotesViewMode, boolean>>(() => ({
    board: view === 'board',
    table: view === 'table',
  }));

  const toggle = () => {
    const next: NotesViewMode = view === 'board' ? 'table' : 'board';

    setView(next);
    setMounted((current) =>
      current[next] ? current : { ...current, [next]: true },
    );
  };

  return { isBoardView: view === 'board', mounted, toggle, view };
};
