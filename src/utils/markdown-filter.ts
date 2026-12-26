/**
 * 预览正文的通用筛选：**全部 / 某个 `##` 小节** + 关键词，按标题块裁正文。
 *
 * 技术笔记、学习笔记、文件页这类「没有固定文档语义」的 Markdown 都用这一份：
 * 范围档取二级标题的标题原文（同名小节合并成一档），关键词按块内任意文本（含标题）匹配，
 * 两档同时生效即「与」。英语笔记（讲解 / 习题 / 错题）与公考（错题 / 练习历史）的语义档
 * 不进这里——那些在各自页面的 `utils/filter-markdown.ts`；公考只有「全部 / 某小节」这一档
 * 回来复用本文件，避免同一段裁块逻辑写第三份。
 *
 * 只删不改：返回的仍是合法 Markdown；编辑与保存始终用未筛选的原文。
 */

import {
  chunkText,
  markdownHeadingText,
  splitMarkdownChunks,
} from '@/utils/markdown-chunks';
import type { MarkdownChunk } from '@/utils/markdown-chunks';

/** 范围档「全部内容」的取值；其余档是小节标题原文 */
export const MARKDOWN_ALL_SCOPE = 'all';

/** 通用预览筛选条件：范围 + 关键词 */
export type MarkdownSectionFilterCondition = {
  /** `all` 或某个 `##` 小节的标题原文 */
  scope: string;
  keyword: string;
};

/** 范围档的层级：通用口径与公考一致，统一用二级标题分节 */
const SECTION_LEVEL = 2;

/**
 * 某一块所属的小节标题：沿父链找最近的二级标题。
 *
 * 前言与一级标题下没有小节的块返回 null——它们只在「全部内容」里出现，
 * 不能被任何一个范围档收进来。
 */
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
 * 下拉里除「全部内容」之外就列这一份；当前文档没有 `##` 小节时返回空数组，
 * 面板只留关键词一档。
 */
export const listMarkdownSections = (markdown: string): string[] => {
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
 * 按「范围 + 关键词」裁正文。
 *
 * 保留命中的块与它们的祖先标题（祖先只出标题、不出正文），没命中的同级正文一律不出现。
 *
 * @param markdown 文档原文
 * @param condition 范围（`all` / 小节标题）+ 关键词
 * @returns 只含命中内容的 Markdown；一条都不命中时返回空串
 */
export const filterMarkdownSections = (
  markdown: string,
  condition: MarkdownSectionFilterCondition,
): string => {
  const keyword = condition.keyword.trim().toLowerCase();
  const { scope } = condition;

  if (scope === MARKDOWN_ALL_SCOPE && keyword === '') {
    return markdown;
  }

  const chunks = splitMarkdownChunks(markdown);
  const sections = chunks.map((_, index) => sectionTitleOf(chunks, index));
  const hit = chunks.map(
    (chunk, index) =>
      (scope === MARKDOWN_ALL_SCOPE || sections[index] === scope) &&
      (keyword === '' || chunkText(chunk).toLowerCase().includes(keyword)),
  );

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
