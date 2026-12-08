/**
 * 子区域预览里那个「只看错题」勾选框的口径（英语笔记专用）。
 *
 * 只在有题目的区块上出现（「本轮习题」那一节，见 `hasQuestionBlocks`）：讲解、原文这类区块
 * 勾了也没东西可筛，不该露一个勾了也不变化的开关。
 * 勾上后按预览筛选的 `wrong` 档裁这一段正文——判定不是 ✅ 的题留下，没写判定的不算错题；
 * 本轮信息表（生成时间 / 得分 / 题量与错题数）始终保留，与主预览选「只看错题」是同一份口径
 * （`filterNoteMarkdown`）。
 *
 * 弹窗不认识「错题」这个词，它只画勾选框并按 `apply` 裁正文；文案与口径都写在页面这一侧。
 */

import type { MarkdownPreviewSectionFocus } from '@/components/modals/MarkdownPreviewModal';

import { filterNoteMarkdown, hasQuestionBlocks } from './filter-markdown';

export const NOTE_SECTION_FOCUS: MarkdownPreviewSectionFocus = {
  apply: (markdown) =>
    filterNoteMarkdown(markdown, { keyword: '', scope: 'wrong' }),
  available: (section) => hasQuestionBlocks(section.markdown),
  emptyHint: '这一段没有判错的题。',
  hint: '只显示判定不是 ✅ 的题，不影响笔记本身',
  label: '只看错题',
};
