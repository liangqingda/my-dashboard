import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';

import { openLinksInNewTab, remarkWikilinks } from './utils';

/**
 * 渲染链的插件表：全站只有这一份。
 * 固定引用、不在渲染时重建数组——每次换新数组都要让 `react-markdown` 重新组装一遍解析链。
 * 顺序有依赖：`openLinksInNewTab` 排在 `rehypeRaw` 之后，才看得到行内 HTML 里的 `<a>`。
 */
export const REMARK_PLUGINS = [remarkGfm, remarkWikilinks];

export const REHYPE_PLUGINS = [rehypeRaw, openLinksInNewTab];
