/**
 * 公考笔记预览正文的筛选：**按 `##` 小节选范围 + 关键词包含**。
 *
 * 公考的笔记、错题、练习记录三种结构里，能稳定当「范围」的只有二级标题：
 * 笔记是 `## 1. 考什么` … `## 8. 资料链接`，错题是 `## 1. 题目与我的答案` … `## 5. 复查`，
 * 练习记录每轮一个 `## 🧪 本轮习题`（同名小节合并成一档）。范围值是去掉 `##` 与行内锚点后的
 * 小节标题原文，所以同一档在同类文档之间可复用；当前文档没有这一节时由上层按「全部」处理。
 *
 * 只删不改：返回的仍是合法 Markdown；编辑与保存始终用未筛选的原文（这一页只读，也不经过这里）。
 */

import { chunkText, markdownHeadingText, splitMarkdownChunks } from '@/utils/markdown-chunks';
import type { MarkdownChunk } from '@/utils/markdown-chunks';

import { PREVIEW_ALL_SCOPE } from '../constants';

/** 预览筛选条件：范围值 + 关键词 */
export type GovJobPreviewCondition = {
  /** `all` 或某个 `##` 小节的标题 */
  scope: string;
  keyword: string;
};

/** 范围档的层级：公考统一用二级标题分节 */
const SECTION_LEVEL = 2;

/** 某一块所属的小节标题：沿父链找最近的二级标题；前言与一级标题下没有小节的块返回 null */
const sectionTitleOf = (
  chunks: MarkdownChunk[],
  index: number,
): string | null => {
  let current = index;

  while (current >= 0) {
    const chunk = chunks[current];

    if (chunk.level === SECTION_LEVEL && chunk.heading !== null) {
      return markdownHeadingText(chunk.heading);
    }

    current = chunk.parent;
  }

  return null;
};

/**
 * 当前正文里能当范围档的小节标题：按出现顺序、同名合并。
 *
 * 练习记录每轮都有 `## 🧪 本轮习题`，合并后仍是一档，选它就跨轮全筛。
 */
export const listPreviewSections = (markdown: string): string[] => {
  const sections: string[] = [];

  for (const chunk of splitMarkdownChunks(markdown)) {
    if (chunk.level !== SECTION_LEVEL || chunk.heading === null) {
      continue;
    }

    const title = markdownHeadingText(chunk.heading);

    if (title !== '' && !sections.includes(title)) {
      sections[sections.length] = title;
    }
  }

  return sections;
};

/**
 * 按条件裁正文。
 *
 * @param markdown 笔记原文
 * @param condition 范围（`all` 或小节标题）+ 关键词
 * @returns 只含命中块与祖先标题的 Markdown；一条都不命中时返回空串
 */
export const filterGovJobMarkdown = (
  markdown: string,
  condition: GovJobPreviewCondition,
): string => {
  const keyword = condition.keyword.trim().toLowerCase();
  const { scope } = condition;

  if (scope === PREVIEW_ALL_SCOPE && keyword === '') {
    return markdown;
  }

  const chunks = splitMarkdownChunks(markdown);
  const sections = chunks.map((_, index) => sectionTitleOf(chunks, index));
  const hit = chunks.map((chunk, index) => {
    const inScope = scope === PREVIEW_ALL_SCOPE || sections[index] === scope;

    return (
      inScope &&
      (keyword === '' || chunkText(chunk).toLowerCase().includes(keyword))
    );
  });

  /** 只保留标题行的祖先块：命中内容之外的同级正文一律不出现 */
  const headingOnly = new Set<number>();

  /** 顺着父链往上记一层：祖先只出标题，不出正文 */
  const keepAncestorHeadings = (index: number): void => {
    const { parent } = chunks[index];

    if (parent >= 0) {
      headingOnly.add(parent);
      keepAncestorHeadings(parent);
    }
  };

  hit.forEach((kept, index) => {
    if (kept) {
      keepAncestorHeadings(index);
    }
  });

  const parts = chunks
    .map((chunk, index) => {
      if (hit[index]) {
        return chunkText(chunk);
      }

      return headingOnly.has(index) && chunk.heading !== null
        ? chunk.heading
        : '';
    })
    .filter((part) => part !== '');

  return parts.length > 0 ? `${parts.join('\n\n')}\n` : '';
};
