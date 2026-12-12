/**
 * 把 Markdown 按标题切成块（预览正文筛选共用，英语笔记与公考页都读这一份）。
 *
 * 块 = 一行标题 + 它到下一条标题之间的正文；第一个标题之前的内容合成一个 `level: 0`
 * 的前言块。块之间记 `parent`（最近的更高级标题），筛选时用来「只留命中块与它的祖先标题」。
 *
 * 两条容易踩的线：
 * - 空行不是分隔符：列表、表格、折叠块都要跟着自己的标题走；
 * - 代码围栏里的 `#` 不是标题，围栏要成对跳过，否则注释会把后面的层级全顶偏。
 */

/** 一个标题块：标题行 + 它下面到下一个标题之间的行 */
export type MarkdownChunk = {
  /** 标题层级 1–4；0 表示第一个标题之前的前言 */
  level: number;
  /** 标题行原文；前言为 null */
  heading: string | null;
  /** 标题之后、下一个标题之前的行 */
  lines: string[];
  /** 父块下标；-1 表示顶层 */
  parent: number;
};

/** 标题行：1–4 个 # 加空白再加标题文本（与标题目录、块编辑器的口径一致） */
const HEADING_LINE = /^(#{1,4})\s+\S/u;

/** 代码围栏：围栏里的 `#` 不是标题，要跳过 */
const FENCE = /^(?:```|~~~)/u;

/** 块的可搜索 / 可输出原文 */
export const chunkText = (chunk: MarkdownChunk): string =>
  (chunk.heading === null ? chunk.lines : [chunk.heading, ...chunk.lines]).join(
    '\n',
  );

/**
 * 把正文按标题切成块。
 */
export const splitMarkdownChunks = (markdown: string): MarkdownChunk[] => {
  const lines = markdown.replace(/\r\n/gu, '\n').split('\n');
  const chunks: MarkdownChunk[] = [];
  /** 可作父级的块下标栈：遇到同级或更高级的标题就弹掉，剩下的最后一个就是父块 */
  const open: number[] = [];

  let heading: string | null = null;
  let level = 0;
  let body: string[] = [];
  let inFence = false;

  /** 收掉当前块：算好父级、入列，父级栈交给下一个标题接着用 */
  const flush = (): void => {
    const chunk: MarkdownChunk = { heading, level, lines: body, parent: -1 };

    if (heading !== null) {
      while (open.length > 0 && chunks[open[open.length - 1]].level >= level) {
        open.length -= 1;
      }

      chunk.parent = open.length > 0 ? open[open.length - 1] : -1;
    }

    chunks[chunks.length] = chunk;

    if (heading !== null) {
      open[open.length] = chunks.length - 1;
    }

    heading = null;
    level = 0;
    body = [];
  };

  for (const line of lines) {
    const trimmed = line.trimStart();

    if (inFence) {
      body[body.length] = line;

      if (FENCE.test(trimmed)) {
        inFence = false;
      }

      continue;
    }

    if (FENCE.test(trimmed)) {
      inFence = true;
      body[body.length] = line;

      continue;
    }

    const matched = HEADING_LINE.exec(line);

    if (matched) {
      flush();
      heading = line.trimEnd();
      level = matched[1].length;

      continue;
    }

    body[body.length] = line;
  }

  flush();

  return chunks;
};

/** 标题行的文本：去掉 `#`、行内 HTML（如 `<a id="…">`）与首尾空白 */
export const markdownHeadingText = (heading: string): string =>
  heading
    .replace(/^#{1,4}\s+/u, '')
    .replace(/<[^>]*>/gu, '')
    .trim();
