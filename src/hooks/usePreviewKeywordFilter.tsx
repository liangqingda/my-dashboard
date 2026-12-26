/**
 * 预览弹窗的关键词筛选槽：只有关键词一档，条件按页面标识持久化。
 *
 * 面板复用 `MarkdownPreviewFilterPanel`（不传范围档时它只画输入框、命中计数与重置）。
 * 技术笔记、学习笔记、文件页以及它们在程序坞里的窗都用这一份；
 * 英语笔记、公考另外带自己的文档语义档，各自在页面 hooks 里实现。
 */

import { useCallback, useMemo } from 'react';

import type { MarkdownPreviewFilter } from '@/components/modals/MarkdownPreviewModal';
import MarkdownPreviewFilterPanel from '@/components/panels/MarkdownPreviewFilterPanel';
import { STRING_CODEC } from '@/utils/local-storage';
import { filterMarkdown } from '@/utils/markdown-filter';
import { scopedStorageKey } from '@/utils/page-storage';

import { useStoredState } from './useStoredState';

/** 关键词筛选的入参：存储命名空间与文案由调用方给 */
export type PreviewKeywordFilterOptions = {
  /** 页面标识（`@/utils/page-storage` 的口径）：同一份筛选条件按它分命名空间 */
  scope: string;
  /** 关键词输入框的占位文案：各页文档结构不同，由调用方给 */
  placeholder: string;
};

/**
 * 预览态关键词筛选：命中块连同祖先标题一起留下，其余正文不出现。
 *
 * @param options 页面标识与占位文案
 * @returns `MarkdownPreviewModal` 的 `filter` 槽直接吃返回值
 */
export const usePreviewKeywordFilter = ({
  placeholder,
  scope,
}: PreviewKeywordFilterOptions): MarkdownPreviewFilter => {
  const [keyword, setKeyword] = useStoredState<string>(
    scopedStorageKey(scope, 'preview-keyword'),
    STRING_CODEC,
  );

  /** 有条件生效：决定弹窗图标高亮，以及筛空后显示提示而不是一片空白 */
  const active = keyword.trim() !== '';

  /** 预览态取正文：没条件时原样返回，省掉一次整篇切块 */
  const apply = useCallback(
    (text: string) => (active ? filterMarkdown(text, { keyword }) : text),
    [active, keyword],
  );

  const reset = useCallback(() => {
    setKeyword('');
  }, [setKeyword]);

  return useMemo<MarkdownPreviewFilter>(
    () => ({
      active,
      apply,
      keyword,
      render: ({ navigation }) => (
        <MarkdownPreviewFilterPanel
          active={active}
          keyword={keyword}
          navigation={navigation}
          onKeywordChange={setKeyword}
          onReset={reset}
          placeholder={placeholder}
        />
      ),
    }),
    [active, apply, keyword, placeholder, reset, setKeyword],
  );
};
