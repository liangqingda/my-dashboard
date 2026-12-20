/**
 * 全站唯一的 Markdown 渲染层：把一段 Markdown 原文渲染成节点。
 *
 * 锁的是**渲染栈**本身——`react-markdown` + gfm（表格 / 任务列表 / 删除线）+ raw（行内 HTML）；
 * 排版、目录、筛选、编辑这些「看完怎么用」都不归它，调用方自己包语义容器与样式。
 *
 * 只吃 `markdown` 一个字符串、并按它 `memo`：内容没变就不重新解析（长文档整篇解析要几十毫秒），
 * 调用方不必再套一层 `useMemo`。
 */

import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';

import { REHYPE_PLUGINS, REMARK_PLUGINS } from './constants';
import { normalizeWikilinkBackticks, transformMarkdownUrl } from './utils/links';

/** Markdown 渲染层的入参 */
export type FreeMarkdownProps = {
  /** 要渲染的 Markdown 原文（不在这里做筛选 / 裁剪） */
  markdown: string;
  /**
   * 调用方补的节点覆盖（表格排版这类渲染之外的排版增量）；渲染栈（插件表）仍锁在本组件。
   * 覆盖对象要在模块级定义成常量：`memo` 浅比较 props，内联对象每次都是新身份，会冲掉缓存。
   */
  components?: Components;
};

const FreeMarkdown = ({ components, markdown }: FreeMarkdownProps) => (
  <Markdown
    components={components}
    rehypePlugins={REHYPE_PLUGINS}
    remarkPlugins={REMARK_PLUGINS}
    urlTransform={transformMarkdownUrl}
  >
    {normalizeWikilinkBackticks(markdown)}
  </Markdown>
);

export default memo(FreeMarkdown);
