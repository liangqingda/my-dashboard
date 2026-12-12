/**
 * 子区域预览里那个「只看错题」勾选框的口径（公考笔记专用）。
 *
 * 只在有题目的区块上出现（练习记录的 `## 🧪 本轮习题` 那一节）：讲解、概念、资料这类
 * 区块勾了也没东西可筛，不该露一个勾了也不变化的开关。
 * 勾上后按预览筛选的 `wrong` 档裁这一段正文——`**判定**` 不是 ✅ 的题留下，没写判定的不算；
 * 与主预览选「只看错题」是同一份口径（`filterGovJobMarkdown`）。
 *
 * 弹窗不认识「错题」这个词，它只画勾选框并按 `apply` 裁正文；文案与口径都写在页面这一侧。
 */

import type { MarkdownPreviewSectionFocus } from '@/components/modals/MarkdownPreviewModal';

import { PREVIEW_WRONG_SCOPE } from '../constants';

import {
  filterGovJobMarkdown,
  hasQuestionBlocks,
} from './filter-markdown';

export const GOV_JOB_SECTION_FOCUS: MarkdownPreviewSectionFocus = {
  apply: (markdown) =>
    filterGovJobMarkdown(markdown, {
      keyword: '',
      scope: PREVIEW_WRONG_SCOPE,
    }),
  available: (section) => hasQuestionBlocks(section.markdown),
  emptyHint: '这一段没有判错的题。',
  hint: '只显示判定不是 ✅ 的题，不影响笔记本身',
  label: '只看错题',
};
