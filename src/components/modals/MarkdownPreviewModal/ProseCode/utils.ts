/**
 * 代码块的纯逻辑：语言 token 怎么认、行数怎么数、角标文案怎么取。
 * 渲染、折叠状态与样式归同目录的 `index.tsx` / `index.scss`。
 */

import { isCodeLanguageRegistered } from '@/components/file-preview/FreeMarkdown/utils/syntax-highlight';

import { LANGUAGE_LABELS } from './constants';

/** 围栏语言落在 `code` 的元素 `className` 上，可能夹着 `hljs` 这类别的类；取第一段 `language-*` */
const LANGUAGE_TOKEN_PATTERN = /(?:^|\s)language-([^\s]+)/u;

/**
 * 取代码块的围栏语言 token（原样，可能带大写）。
 *
 * @param className `code` 元素的 `className`；没写语言时为 `undefined` 或空串
 */
export const readLanguageToken = (className?: string): string | null => {
  const match = LANGUAGE_TOKEN_PATTERN.exec(className ?? '');

  return match?.[1] ?? null;
};

/**
 * 数代码块有几行。
 *
 * 围栏代码的文本几乎总以换行收尾（`code` 结束前的那个换行），直接按 `\n` 切会多出一行空的；
 * 所以先剥掉一个收尾换行，空文本按 1 行算（一个空块仍占一行高度）。
 */
export const countCodeLines = (text: string): number => {
  if (text === '') {
    return 1;
  }

  return text.replace(/\n$/u, '').split('\n').length;
};

/**
 * 行号槽的文本：每行一个数字，行间用换行分隔（槽是 `white-space: pre`，靠换行排版）。
 *
 * 只给可见范围内的编号；折叠时超出的编号跟着容器一起被裁掉，不单独截。
 */
export const lineNumberText = (count: number): string =>
  Array.from({ length: count }, (_, index) => String(index + 1)).join('\n');

/** 角标内容：`label` 为 `null` 表示没有围栏语言，不挂角标 */
export type CodeBlockLabel = {
  /** 角标文案：登记过的语言给规范名，没登记的原样给 token */
  label: string | null;
  /** 写了语言但没登记 grammar：角标后面跟一句「未支持着色」 */
  unsupported: boolean;
};

/**
 * 由围栏语言 token 算角标。
 *
 * 认不认识只问 `isCodeLanguageRegistered`（与着色同一条判断），这里不另写语言名单；
 * `LANGUAGE_LABELS` 里查不到时退回 token 本身，保证角标不空。
 */
export const codeBlockLabel = (token: string | null): CodeBlockLabel => {
  if (token === null) {
    return { label: null, unsupported: false };
  }

  if (!isCodeLanguageRegistered(token)) {
    return { label: token, unsupported: true };
  }

  return { label: LANGUAGE_LABELS[token] ?? token, unsupported: false };
};
