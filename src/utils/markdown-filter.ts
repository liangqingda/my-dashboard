/**
 * 预览正文的通用筛选：按标题块裁正文，保留命中块与它们的祖先标题。
 *
 * 技术笔记、学习笔记、文件页只按关键词筛（不传 `scope`）；公考另有一档
 * 「某个 `##` 小节」的范围，传 `scope` 复用同一份裁块遍历，免得同一段逻辑写两遍。
 * 英语笔记（讲解 / 习题 / 错题）的语义档留在它自己的 `utils/filter-markdown.ts`，不进这里。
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

/** 通用预览筛选条件 */
export type MarkdownFilterCondition = {
  /** 只留这个 `##` 小节里的内容；不传或传 `all` 表示全部，只按关键词筛 */
  scope?: string;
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
 * 给需要「按小节筛」的调用方（公考下拉）用；只按关键词筛的调用方不需要它。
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
 * 按条件裁正文。
 *
 * @param markdown 文档原文
 * @param condition 关键词；需要按小节收时再给 `scope`
 * @returns 只含命中内容的 Markdown；一条都不命中时返回空串
 */
export const filterMarkdown = (
  markdown: string,
  condition: MarkdownFilterCondition,
): string => {
  const keyword = condition.keyword.trim().toLowerCase();
  const { scope } = condition;
  const section =
    scope === undefined || scope === MARKDOWN_ALL_SCOPE ? null : scope;

  if (section === null && keyword === '') {
    return markdown;
  }

  const chunks = splitMarkdownChunks(markdown);
  const sections =
    section === null
      ? null
      : chunks.map((_, index) => sectionTitleOf(chunks, index));
  const hit = chunks.map(
    (chunk, index) =>
      (sections === null || sections[index] === section) &&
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
