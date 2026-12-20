/**
 * 筛选关键词的「草稿 + 提交」口径：打字过程中不筛，回车 / 离开输入框 / 点清空才生效。
 *
 * 列表页的关键词条件写进地址栏（`useUrlFilterParam`），若每敲一个字符就写一次 URL，
 * 既攒一串导航、也让列表在输入中途反复重排；所以输入框显示草稿，条件只在明确「搜」的那一刻提交。
 * 提交后回到受控状态：外部改条件（重置、浏览器后退、复制链接进入）草稿立刻跟上已生效的值。
 *
 * 用法：把返回值原样铺到 `FreeSearchInput`；面板不需要再自己存一份关键词。
 * 例外见 `MarkdownPreviewFilterPanel`：预览正文那档是「边输边数命中、Enter 跳下一个」，
 * 属于搜索定位而不是列表筛选，不套这一套。
 */

import { useCallback, useState } from 'react';
import type { KeyboardEventHandler } from 'react';

/** 铺给 `FreeSearchInput` 的一套 props，外加主动提交 */
export type UseSearchDraftResult = {
  /** 输入框里显示的值（草稿） */
  value: string;
  /** 改草稿；清空即刻提交，不用再按一次回车 */
  onChange: (value: string) => void;
  /** 回车提交 */
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
  /** 离开输入框时把没提交的草稿提交掉，避免点了外面就悄悄丢了输入 */
  onBlur: () => void;
  /** 立刻提交当前草稿（组合键行为要自己拦 Enter 时用） */
  commit: () => void;
};

export const useSearchDraft = (
  committed: string,
  onSubmit: (value: string) => void,
): UseSearchDraftResult => {
  /**
   * 正在编辑的草稿：null 表示「跟着已生效的值走」。
   * 用「草稿 + 回落」而不是把提交过的值再存一份 state——外部改条件（重置、后退）时
   * 草稿一旦清空就自然显示新值，不需要在 effect 里对齐两份状态。
   */
  const [editing, setEditing] = useState<string | null>(null);
  const value = editing ?? committed;

  const commit = useCallback(
    (next: string) => {
      setEditing(null);

      if (next !== committed) {
        onSubmit(next);
      }
    },
    [committed, onSubmit],
  );

  const commitDraft = useCallback(() => commit(value), [commit, value]);

  const handleChange = useCallback(
    (next: string) => {
      // 清空按钮要求即刻生效：点完就该看到列表恢复，不再等一次回车
      if (next === '') {
        commit('');
      } else {
        setEditing(next);
      }
    },
    [commit],
  );

  const handleBlur = useCallback(() => commit(value), [commit, value]);

  const handleKeyDown = useCallback<KeyboardEventHandler<HTMLInputElement>>(
    (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        commit(value);
      }
    },
    [commit, value],
  );

  return {
    value,
    onChange: handleChange,
    onKeyDown: handleKeyDown,
    onBlur: handleBlur,
    commit: commitDraft,
  };
};
