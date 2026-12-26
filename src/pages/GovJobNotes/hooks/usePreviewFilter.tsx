/**
 * 公考预览弹窗的筛选槽：条件记在 localStorage，正文按语义档 / `##` 小节 + 关键词裁。
 *
 * 语义档是「只看错题」「练习历史」，其余档从当前正文里取：换一篇笔记 / 错题 / 练习记录，
 * 下拉里就是这一篇的小节。存储值保留原文，当前文档没有这一档时按「全部」展示与筛选，
 * 切回适用的文档再自动还原（不会因为切换就把用户选过的范围清掉）。
 */

import { useCallback, useMemo } from 'react';

import type { MarkdownPreviewFilter } from '@/components/modals/MarkdownPreviewModal';
import MarkdownPreviewFilterPanel from '@/components/panels/MarkdownPreviewFilterPanel';
import { useStoredState } from '@/hooks/useStoredState';
import { STRING_CODEC } from '@/utils/local-storage';
import { listMarkdownSections } from '@/utils/markdown-filter';

import {
  PREVIEW_ALL_SCOPE,
  PREVIEW_HISTORY_SCOPE,
  PREVIEW_KEYWORD_STORAGE_KEY,
  PREVIEW_SCOPE_CODEC,
  PREVIEW_SCOPE_STORAGE_KEY,
  PREVIEW_WRONG_SCOPE,
} from '../constants';
import {
  filterGovJobMarkdown,
  hasPracticeHistory,
  isPracticeSection,
  previewSectionLabel,
} from '../utils/filter-markdown';
import type { GovJobKind } from '../types';

/** 预览正文的筛选：`MarkdownPreviewModal` 的 `filter` 槽直接吃返回值 */
export const usePreviewFilter = (
  markdown: string,
  kind: GovJobKind,
): MarkdownPreviewFilter => {
  const [scope, setScope] = useStoredState<string>(
    PREVIEW_SCOPE_STORAGE_KEY,
    PREVIEW_SCOPE_CODEC,
  );
  const [keyword, setKeyword] = useStoredState<string>(
    PREVIEW_KEYWORD_STORAGE_KEY,
    STRING_CODEC,
  );

  /** 当前正文的小节：同名合并、按出现顺序 */
  const sections = useMemo(() => listMarkdownSections(markdown), [markdown]);

  /** 错题文件本身就是错题，没有「只看错题」这一档 */
  const wrongAvailable = kind !== 'error';

  /** 这一篇有没有练习历史：没有就退回「全部」 */
  const historyAvailable = hasPracticeHistory(markdown);

  /** 旧存储值可能是 `practice` 或小节标题 `🧪 本轮习题`：都按「练习历史」认 */
  const normalizedScope =
    scope === 'practice' || isPracticeSection(scope)
      ? PREVIEW_HISTORY_SCOPE
      : scope;

  /** 当前文档没有存着的那一节 / 这一档不适用：展示与筛选都按「全部」，存储值留着 */
  const effectiveScope =
    normalizedScope === PREVIEW_ALL_SCOPE ||
    (normalizedScope === PREVIEW_WRONG_SCOPE && wrongAvailable) ||
    (normalizedScope === PREVIEW_HISTORY_SCOPE && historyAvailable) ||
    sections.includes(normalizedScope)
      ? normalizedScope
      : PREVIEW_ALL_SCOPE;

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
      ...(wrongAvailable
        ? [{ label: '只看错题', value: PREVIEW_WRONG_SCOPE }]
        : []),
      ...(historyAvailable && !sections.some(isPracticeSection)
        ? [{ label: '练习历史', value: PREVIEW_HISTORY_SCOPE }]
        : []),
      ...sections.map((section) => ({
        label: previewSectionLabel(section),
        value: isPracticeSection(section) ? PREVIEW_HISTORY_SCOPE : section,
      })),
    ],
    [historyAvailable, sections, wrongAvailable],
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
          placeholder="标题、题目、步骤里搜"
          range={{
            data: scopeData,
            label: '筛选范围',
            onChange: setScope,
            value: effectiveScope,
          }}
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
