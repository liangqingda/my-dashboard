import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import http from 'highlight.js/lib/languages/http';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import scss from 'highlight.js/lib/languages/scss';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { createLowlight } from 'lowlight';

/**
 * 代码块语法着色：`FreeMarkdown` 渲染链里的一个 rehype 步骤。
 *
 * 为什么不用现成的 `rehype-highlight`：它把 highlight.js 的 `common`（37 门语言）静态打进产物，
 * 就算传了 `languages` 也只是换运行时注册表、`common` 照旧进包——预览弹窗那个 chunk 会被顶过
 * 500 kB 的告警线。这里只要 lowlight 的着色引擎 + 自己挑的语言，产物只含用得到的那几门。
 *
 * 只认围栏声明的语言（`language-*`），且必须是登记过的；没写语言、或写了 `go` / `lua` 这类没登记的
 * 语言都原样输出——技术笔记里的纯文本块不该被自动识别猜成某门语言。类名到颜色的映射见
 * `src/styles/global.scss`。
 *
 * 要加一门语言：import 它的 grammar，按 highlight.js 的规范名加进 `CODE_LANGUAGES` 即可；
 * `js` / `ts` / `jsx` / `tsx` / `sh` / `yml` / `html` / `md` / `py` 这些短写由 grammar 自带的
 * aliases 认，不用另外登记。
 */
const CODE_LANGUAGES = {
  bash,
  css,
  diff,
  dockerfile,
  http,
  javascript,
  json,
  markdown,
  plaintext,
  python,
  scss,
  sql,
  typescript,
  xml,
  yaml,
};

/** 只用到 rehype 树里的这几项，按结构取用，不把 hast 整套类型铺到调用方 */
type HastNode = {
  children?: HastNode[];
  properties?: Record<string, unknown>;
  tagName?: string;
  type: string;
  value?: string;
};

/** 一个代码块着色后的产出；落到节点上这一步归遍历层，避免直接改函数参数上的属性 */
type HighlightedBlock = {
  children: HastNode[];
  className: string[];
};

/** 围栏语言落在 `code` 上的 class 前缀（`remark-rehype` 的口径） */
const LANGUAGE_CLASS_PREFIX = 'language-';

/** 高亮后的 token class 前缀，与 `global.scss` 的选择器一一对应 */
const TOKEN_CLASS_PREFIX = 'hljs-';

/** 着色容器 class：highlight.js 生态的惯例标记，样式本身不依赖它 */
const HIGHLIGHT_CONTAINER_CLASS = 'hljs';

const lowlight = createLowlight(CODE_LANGUAGES);

/** 取 `code` 上的语言名；没写语言返回 `null` */
const readLanguage = (code: HastNode): string | null => {
  const classNames = code.properties?.className;

  if (!Array.isArray(classNames)) {
    return null;
  }

  for (const name of classNames) {
    const value = String(name);

    if (value.startsWith(LANGUAGE_CLASS_PREFIX)) {
      return value.slice(LANGUAGE_CLASS_PREFIX.length);
    }
  }

  return null;
};

/** 拼出代码块的纯文本：着色只看文本，行内标签结构不影响结果 */
const readCodeText = (node: HastNode): string => {
  if (node.type === 'text') {
    return node.value ?? '';
  }

  return (node.children ?? []).map(readCodeText).join('');
};

/**
 * 算一个代码块着色后的 children 与 class。
 *
 * @returns 不认识的语言返回 `null`，调用方原样保留
 */
const highlightBlock = (code: HastNode): HighlightedBlock | null => {
  const language = readLanguage(code);

  if (language === null || !lowlight.registered(language)) {
    return null;
  }

  const classNames = Array.isArray(code.properties?.className)
    ? code.properties.className.map(String)
    : [];

  return {
    children: lowlight.highlight(language, readCodeText(code), {
      prefix: TOKEN_CLASS_PREFIX,
    }).children,
    className: [...classNames, HIGHLIGHT_CONTAINER_CLASS],
  };
};

/** 深度遍历：命中 `code` 就替换它的子节点，不再往着色结果里走 */
const visitCodeBlocks = (node: HastNode): void => {
  for (const child of node.children ?? []) {
    if (child.type === 'element' && child.tagName === 'code') {
      const highlighted = highlightBlock(child);

      if (highlighted !== null) {
        child.children = highlighted.children;
        child.properties = {
          ...child.properties,
          className: highlighted.className,
        };
      }

      continue;
    }

    visitCodeBlocks(child);
  }
};

/**
 * 给整篇渲染树里的代码块着色。
 *
 * @param tree rehype 树的根；按结构窄取，调用方传 hast 的 `Root` 即可
 */
export const highlightCodeBlocks = (tree: unknown): void => {
  visitCodeBlocks(tree as HastNode);
};

/** rehype 插件入口：插件表在 `constants.ts`，全站只挂一次 */
export const rehypeSyntaxHighlight = () => highlightCodeBlocks;

/**
 * 围栏语言 token 是否登记过 grammar（规范名与 aliases 都算，`ts` / `sh` 一并认）。
 *
 * 渲染层的语言角标问这一句就够：它和着色用的是同一张注册表，不另写一份语言名单。
 */
export const isCodeLanguageRegistered = (token: string): boolean =>
  lowlight.registered(token);
