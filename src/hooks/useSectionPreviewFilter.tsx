/**
 * 预览弹窗「按 `##` 小节 + 关键词」的筛选槽：条件按页面标识持久化，
 * 面板的外观与交互都走 `MarkdownPreviewFilterPanel`。
 *
 * 技术笔记、学习笔记、文件页（以及它们在程序坞里的窗）用这一份；
 * 英语笔记、公考带自己的文档语义档（讲解 / 习题 / 错题 / 练习历史），
 * 各自在页面 hooks 里实现，不复用这里。
 */

import { useCallback, useMemo } from 'react';

import type { MarkdownPreviewFilter } from '@/components/modals/MarkdownPreviewModal';
import MarkdownPreviewFilterPanel from '@/components/panels/MarkdownPreviewFilterPanel';
import { STRING_CODEC } from '@/utils/local-storage';
import {
  filterMarkdownSections,
  listMarkdownSections,
  MARKDOWN_ALL_SCOPE,
} from '@/utils/markdown-filter';
import { scopedStorageKey } from '@/utils/page-storage';

import { useStoredState } from './useStoredState';

/** 通用预览筛选的入参：存储命名空间与文案由调用方给 */
export type SectionPreviewFilterOptions = {
  /** 页面标识（`@/utils/page-storage` 的口径）：同一份筛选条件按它分命名空间 */
  scope: string;
  /** 关键词输入框的占位文案：各页文档结构不同，由调用方给 */
  placeholder: string;
};

/**
 * 通用预览筛选：范围是当前正文的 `##` 小节（同名合并），关键词按块内任意文本匹配。
 *
 * @param markdown 当前这一篇的正文；换篇后范围档随正文重算，存储值留着
 * @param options 页面标识与占位文案
 * @returns `MarkdownPreviewModal` 的 `filter` 槽直接吃返回值
 */
export const useSectionPreviewFilter = (
  markdown: string,
  { placeholder, scope }: SectionPreviewFilterOptions,
): MarkdownPreviewFilter => {
  const [storedScope, setScope] = useStoredState<string>(
    scopedStorageKey(scope, 'preview-scope'),
    STRING_CODEC,
  );
  const [keyword, setKeyword] = useStoredState<string>(
    scopedStorageKey(scope, 'preview-keyword'),
    STRING_CODEC,
  );

  const sections = useMemo(() => listMarkdownSections(markdown), [markdown]);

  /** 当前正文没有存着的那一节：展示与筛选都按「全部」，存储值留着，切回有这一节的文档再还原 */
  const effectiveScope =
    storedScope === MARKDOWN_ALL_SCOPE || sections.includes(storedScope)
      ? storedScope
      : MARKDOWN_ALL_SCOPE;

  const active = effectiveScope !== MARKDOWN_ALL_SCOPE || keyword.trim() !== '';

  /** 预览态取正文：没条件时原样返回，省掉一次整篇切块 */
  const apply = useCallback(
    (text: string) =>
      active
        ? filterMarkdownSections(text, { keyword, scope: effectiveScope })
        : text,
    [active, effectiveScope, keyword],
  );

  const reset = useCallback(() => {
    setScope(MARKDOWN_ALL_SCOPE);
    setKeyword('');
  }, [setKeyword, setScope]);

  const scopeData = useMemo(
    () => [
      { label: '全部内容', value: MARKDOWN_ALL_SCOPE },
      ...sections.map((section) => ({ label: section, value: section })),
    ],
    [sections],
  );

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
          onScopeChange={setScope}
          placeholder={placeholder}
          scope={effectiveScope}
          scopeData={scopeData}
        />
      ),
    }),
    [
      active,
      apply,
      effectiveScope,
      keyword,
      placeholder,
      reset,
      scopeData,
      setKeyword,
      setScope,
    ],
  );
};
