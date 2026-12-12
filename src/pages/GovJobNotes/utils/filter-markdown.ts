/**
 * 公考笔记预览正文的筛选：**全部 / 只看错题 / 练习历史 / 按 `##` 小节**，再叠关键词。
 *
 * 公考的笔记、错题、练习记录三种结构里，能稳定当「范围」的只有二级标题：
 * 笔记是 `## 1. 考什么` … `## 8. 资料链接`，错题是 `## 1. 题目与我的答案` … `## 5. 复查`，
 * 练习记录每轮一个 `## 🧪 本轮习题`（同名小节合并成一档）。范围值是去掉 `##` 与行内锚点后的
 * 小节标题原文，所以同一档在同类文档之间可复用；当前文档没有这一节时由上层按「全部」处理。
 *
 * 「练习历史」这一档只留文档标题与文首那份「练习历史」索引（各轮链接），
 * 不铺开任何一轮的得分表与题目；练习记录的 `## 🧪 本轮习题` 小节就映射到这一档。
 *
 * 「只看错题」与英语笔记同一份判定：`### n. 题型` / `### 第 n 题` 的题目块里，
 * `**判定**` 不是 ✅ 的算错题（❌ / ⚠️ 都算，没写判定不算）；每轮开头那张本轮信息表
 * （生成时间 / 本轮得分 / 题量与错题数）始终保留，先交代得分再列错题。
 *
 * 只删不改：返回的仍是合法 Markdown；编辑与保存始终用未筛选的原文（这一页只读，也不经过这里）。
 */

import {
  chunkText,
  markdownHeadingText,
  splitMarkdownChunks,
} from '@/utils/markdown-chunks';
import type { MarkdownChunk } from '@/utils/markdown-chunks';

import {
  PREVIEW_ALL_SCOPE,
  PREVIEW_HISTORY_SCOPE,
  PREVIEW_WRONG_SCOPE,
} from '../constants';

/** 预览筛选条件：范围值 + 关键词 */
export type GovJobPreviewCondition = {
  /** `all` / `wrong` / `history` / 某个 `##` 小节的标题 */
  scope: string;
  keyword: string;
};

/** 范围档的层级：公考统一用二级标题分节 */
const SECTION_LEVEL = 2;

/** 练习记录的小节标题：每轮都是 `🧪 本轮习题`，可能带行内锚点 */
const PRACTICE_SECTION = /本轮习题$/u;

/** 这一档是不是练习记录的小节（下拉里显示为「练习历史」） */
export const isPracticeSection = (title: string): boolean =>
  PRACTICE_SECTION.test(title);

/** 练习历史的行：文首 `练习历史：` 或独立的 `## 练习历史` 小节 */
const HISTORY_LINE = /^练习历史/u;
const HISTORY_HEADING = /练习历史/u;

/** 判定行：练习记录里的 `**判定**：✅ 正确` / `❌ 错误（正确答案 C）` */
const VERDICT_LINE = /\*\*判定\*\*：\s*(.+)$/u;

/**
 * 题目块：练习记录是 `### 1. 定义判断`，知识点笔记的自测是 `### 第 1 题`。
 * 讲解类小节里的 `###` 小标题不算。
 */
const QUESTION_HEADING = /^#{3}\s+(?:\d+\s*[.．、]|第\s*\d+\s*题)/u;

/** 一轮的 HTML 信息表：整张表连着标题，不拆行 */
const TABLE_BLOCK = /<table\b[\s\S]*?<\/table>/iu;

/** 这一块是不是「做错了」的题目：❌ / ⚠️ 都算，没写判定不算 */
const isWrongAnswer = (chunk: MarkdownChunk): boolean => {
  for (const line of chunk.lines) {
    const verdict = VERDICT_LINE.exec(line);

    if (verdict) {
      return !verdict[1].trim().startsWith('✅');
    }
  }

  return false;
};

/** 这一块是题目块吗（只看错题的适用范围判断） */
const isQuestionChunk = (chunk: MarkdownChunk): boolean =>
  chunk.heading !== null && QUESTION_HEADING.test(chunk.heading);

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

/** 块里的本轮信息表：没有返回空串 */
const tableBlockOf = (chunk: MarkdownChunk): string => {
  if (chunk.level > 1) {
    return '';
  }

  return TABLE_BLOCK.exec(chunk.lines.join('\n'))?.[0] ?? '';
};

/**
 * 这一块里的练习历史：标题行 + 从 `练习历史：` 开始的那段（含各轮链接）。
 *
 * 练习记录把索引写在文首 H1 的正文里（前面还有一句说明），所以取标题 + 从
 * `练习历史` 这一行起的正文；独立成 `## 练习历史` 小节时整块都是历史。
 */
const historyBlockOf = (chunk: MarkdownChunk): string => {
  if (
    chunk.heading !== null &&
    HISTORY_HEADING.test(markdownHeadingText(chunk.heading))
  ) {
    return chunkText(chunk);
  }

  const start = chunk.lines.findIndex((line) =>
    HISTORY_LINE.test(line.trimStart()),
  );

  if (start === -1) {
    return '';
  }

  return [chunk.heading, ...chunk.lines.slice(start)]
    .filter((line): line is string => line !== null)
    .join('\n');
};

/** 这一篇有没有练习历史（决定下拉里出不出这一档） */
export const hasPracticeHistory = (markdown: string): boolean =>
  splitMarkdownChunks(markdown).some((chunk) => historyBlockOf(chunk) !== '');

/**
 * 当前正文里能当范围档的小节标题：按出现顺序、同名合并。
 *
 * 练习记录每轮都有 `## 🧪 本轮习题`，合并后仍是一档；下拉里它显示为「练习历史」。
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
 * 范围档的显示文案：`## 🧪 本轮习题` 这一档叫「练习历史」。
 *
 * 存储值仍是标题原文（下拉换成语义档 `history` 由上层映射），只换叫法——
 * 练习记录每轮都是这个小节，用户认的是「练习历史」这件事。
 */
export const previewSectionLabel = (title: string): string =>
  isPracticeSection(title) ? '练习历史' : title;

/**
 * 这一段里有没有题目块。
 *
 * 给子区域预览的「只看错题」用：讲解、原文这类区块没有题目，勾了也不会变化，
 * 不该露一个这样的开关。
 */
export const hasQuestionBlocks = (markdown: string): boolean =>
  splitMarkdownChunks(markdown).some(isQuestionChunk);

/**
 * 按条件裁正文。
 *
 * @param markdown 笔记原文
 * @param condition 范围（`all` / `wrong` / `history` / 小节标题）+ 关键词
 * @returns 只含命中内容的 Markdown；一条都不命中时返回空串
 */
export const filterGovJobMarkdown = (
  markdown: string,
  condition: GovJobPreviewCondition,
): string => {
  const keyword = condition.keyword.trim().toLowerCase();
  const { scope } = condition;
  const wrongOnly = scope === PREVIEW_WRONG_SCOPE;

  if (scope === PREVIEW_ALL_SCOPE && keyword === '') {
    return markdown;
  }

  const chunks = splitMarkdownChunks(markdown);

  /** 练习历史：只有文首那一份索引，命中直接交出，不走块级祖先逻辑 */
  if (scope === PREVIEW_HISTORY_SCOPE) {
    const blocks = chunks
      .map(historyBlockOf)
      .filter((block) => block !== '')
      .filter(
        (block) =>
          keyword === '' || block.toLowerCase().includes(keyword),
      );

    return blocks.length > 0 ? `${blocks.join('\n\n')}\n` : '';
  }

  const sections = chunks.map((_, index) => sectionTitleOf(chunks, index));
  const hit = chunks.map((chunk, index) => {
    if (wrongOnly) {
      return (
        isWrongAnswer(chunk) &&
        (keyword === '' || chunkText(chunk).toLowerCase().includes(keyword))
      );
    }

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
      /** 只看错题：每轮开头的得分表跟着所在的一级标题留下 */
      const table = wrongOnly ? tableBlockOf(chunk) : '';

      if (table !== '' && chunk.heading !== null) {
        return `${chunk.heading}\n\n${table}`;
      }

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
