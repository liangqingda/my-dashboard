/**
 * 把渲染出来的 React 节点还原成纯文本：字符串 / 数字直接拼，元素往下钻，数组摊平。
 *
 * `FreeMarkdown` 渲染出的表格与代码块都只有节点，没有原文——表格拿它算列宽权重和要复制的值，
 * 代码块拿它当复制内容与行数来源。这里只认节点结构，不碰 DOM，也不做换行 / 空白规整
 * （规整口径由调用方定：代码块自己剥末尾换行，表格自己 trim）。
 */

import { isValidElement } from 'react';
import type { ReactNode } from 'react';

/**
 * 拼出节点里的纯文本。
 *
 * @param node 任意 React 节点；`null` / 布尔值这类不产文本的节点返回空串
 */
export const readNodeText = (node: ReactNode): string => {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(readNodeText).join('');
  }

  if (isValidElement(node)) {
    return readNodeText((node.props as { children?: ReactNode }).children);
  }

  return '';
};
