/**
 * 公考预览弹窗的筛选槽：条件记在 localStorage，正文按 `##` 小节 + 关键词裁。
 *
 * 范围档不是写死的枚举，而是**从当前正文里取**：换一篇笔记 / 错题 / 练习记录，
 * 下拉里就是这一篇的小节。存储值保留原文，当前文档没有这一节时按「全部」展示与筛选，
 * 切回有这一节的文档再自动还原（不会因为切换就把用户选过的范围清掉）。
 */

import { useCallback, useMemo } from 'react';

import type { MarkdownPreviewFilter } from '@/components/modals/MarkdownPreviewModal';
import MarkdownPreviewFilterPanel from '@/components/panels/MarkdownPreviewFilterPanel';
import { useStoredState } from '@/hooks/useStoredState';

import {
  PREVIEW_ALL_SCOPE,
  PREVIEW_KEYWORD_STORAGE_KEY,
  PREVIEW_SCOPE_CODEC,
  PREVIEW_SCOPE_STORAGE_KEY,
  TEXT_CODEC,
} from '../constants';
import {
  filterGovJobMarkdown,
  listPreviewSections,
} from '../utils/filter-markdown';

/** 预览正文的筛选：`MarkdownPreviewModal` 的 `filter` 槽直接吃返回值 */
export const usePreviewFilter = (markdown: string): MarkdownPreviewFilter => {
  const [scope, setScope] = useStoredState<string>(
    PREVIEW_SCOPE_STORAGE_KEY,
    PREVIEW_SCOPE_CODEC,
  );
  const [keyword, setKeyword] = useStoredState<string>(
    PREVIEW_KEYWORD_STORAGE_KEY,
    TEXT_CODEC,
  );

  /** 当前正文的小节：同名合并、按出现顺序 */
  const sections = useMemo(() => listPreviewSections(markdown), [markdown]);

  /** 当前文档没有存着的那一节：展示与筛选都按「全部」，存储值留着 */
  const effectiveScope =
    scope !== PREVIEW_ALL_SCOPE && !sections.includes(scope)
      ? PREVIEW_ALL_SCOPE
      : scope;

  const active = effectiveScope !== PREVIEW_ALL_SCOPE || keyword.trim() !== '';

  /** 预览态取正文：没条件时原样返回，省掉一次整篇切块 */
  const apply = useCallback(
    (text: string) =>
      active
        ? filterGovJobMarkdown(text, { keyword, scope: effectiveScope })
        : text,
    [active, effectiveScope, keyword],
  );

  const reset = useCallback(() => {
    setScope(PREVIEW_ALL_SCOPE);
    setKeyword('');
  }, [setKeyword, setScope]);

  const scopeData = useMemo(
    () => [
      { label: '全部内容', value: PREVIEW_ALL_SCOPE },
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
          placeholder="标题、题目、步骤里搜"
          scope={effectiveScope}
          scopeData={scopeData}
          scopeLabel="筛选小节"
        />
      ),
    }),
    [
      active,
      apply,
      effectiveScope,
      keyword,
      reset,
      scopeData,
      setKeyword,
      setScope,
    ],
  );
};
