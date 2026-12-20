import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';

import { openLinksInNewTab, remarkWikilinks } from './utils/links';
import { rehypeSyntaxHighlight } from './utils/syntax-highlight';

/**
 * 渲染链的插件表：全站只有这一份。
 * 固定引用、不在渲染时重建数组——每次换新数组都要让 `react-markdown` 重新组装一遍解析链。
 *
 * 顺序有依赖：`openLinksInNewTab` 与 `rehypeSyntaxHighlight` 都排在 `rehypeRaw` 之后，
 * 这样行内 HTML 里手写的 `<a>` / `<pre><code class="language-…">` 也一并处理到。
 * 代码着色的语言清单与实现见 `utils/syntax-highlight.ts`。
 */
export const REMARK_PLUGINS = [remarkGfm, remarkWikilinks];

export const REHYPE_PLUGINS = [rehypeRaw, rehypeSyntaxHighlight, openLinksInNewTab];
