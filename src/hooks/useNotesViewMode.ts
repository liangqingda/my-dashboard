/**
 * 笔记类页面的展示形态：分列看板 / 表格平铺 / 文件夹网格之间切换。
 *
 * 可切的档位由调用方给（第一档是默认值），选中值按页面各记一份（存储键由调用方给）；
 * 已经挂载过的形态留在 `mounted` 里，切回去只切显隐，不把整棵列表拆掉重建。
 * 英语笔记页、公考页与三个笔记 / 知识库页面共用这一份。
 *
 * 档位一定要作为模块级常量传给这里（如 `const VIEW_MODES = ['table', 'grid'] as const`）：
 * 每次渲染新拼一个数组不会读错存储，但会让编解码与回调每次换引用。
 */

import { useCallback, useMemo, useState } from 'react';

import { useStoredState } from '@/hooks/useStoredState';
import { createChoiceCodec } from '@/utils/local-storage';

/** 笔记页支持的展示形态：分列看板 / 表格平铺 / 文件夹网格 */
export type NotesViewMode = 'board' | 'table' | 'grid';

/** 展示形态 hook 暴露的状态与动作 */
export type UseNotesViewModeResult<Mode extends string> = {
  /** 当前形态 */
  view: Mode;
  /** 是否分列看板（只有看板页会问） */
  isBoardView: boolean;
  /** 已经挂载过的展示形态：切过的都留着，来回切只切显隐 */
  mounted: Partial<Record<Mode, boolean>>;
  /** 切到指定形态 */
  setView: (view: Mode) => void;
  /** 只有两档的页面用：在看板与表格之间对切 */
  toggle: () => void;
};

/**
 * @param storageKey 这一页在 localStorage 里的形态键（拼法见 `@/utils/page-storage`）
 * @param modes 可切的形态，第一项是默认值；至少两档（`toggle` 要在前两档之间对切）
 */
export const useNotesViewMode = <Mode extends string>(
  storageKey: string,
  modes: readonly [Mode, Mode, ...Mode[]],
): UseNotesViewModeResult<Mode> => {
  const codec = useMemo(
    () => createChoiceCodec<Mode>(modes, modes[0]),
    [modes],
  );
  const [view, setStoredView] = useStoredState<Mode>(storageKey, codec);
  const [mounted, setMounted] = useState<Partial<Record<Mode, boolean>>>(
    () => ({ [view]: true }) as Partial<Record<Mode, boolean>>,
  );

  const setView = useCallback(
    (next: Mode) => {
      setStoredView(next);
      setMounted((current) =>
        current[next] ? current : { ...current, [next]: true },
      );
    },
    [setStoredView],
  );

  const toggle = useCallback(() => {
    setView(view === modes[0] ? modes[1] : modes[0]);
  }, [modes, setView, view]);

  return { isBoardView: view === 'board', mounted, setView, toggle, view };
};
