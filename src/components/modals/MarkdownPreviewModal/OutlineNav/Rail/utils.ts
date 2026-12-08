/**
 * 图标轨的两处纯计算：图标从标题行首取，浮层里的子标题按层级摊平。
 */

import type { MarkdownOutlineNode } from '@/utils/markdown-outline';

/**
 * 行首编号前缀：`1.` / `2)` / `3、` 这类小节序号，连同后面的空格一并跳过。
 * 编号不是图标，挡在 emoji 前面时要先剥掉再认 emoji（示例：`1. 🧭 概览` → `🧭`）。
 */
const LEADING_NUMBER_PREFIX = /^\d+\s*[.)、]?\s*/;

/**
 * 行首图标：一个 emoji，连同它的变体选择符（`️`）、键帽、肤色修饰与 ZWJ 组合算作一个。
 * 只认编号前缀之后的行首——正文中间随手打的 emoji 不是这一项的图标。
 */
const LEADING_EMOJI =
  /^\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|\u20E3|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/u;

/**
 * 取标题行首的 emoji：先剥掉行首小节编号前缀，再认前缀之后的 emoji。
 *
 * @param text 标题纯文本（与目录列屏上读到的是同一份）
 * @returns 行首 emoji；没有时返回 `null`，调用方回退到默认图标
 */
export const leadingHeadingIcon = (text: string): string | null => {
  const afterPrefix = text.replace(LEADING_NUMBER_PREFIX, '');

  return afterPrefix.match(LEADING_EMOJI)?.[0] ?? null;
};

/** 浮层里的一行子标题：节点本身 + 它相对父级的层级 */
export type OutlineSubtreeRow = {
  /** 这一行的子标题 */
  node: MarkdownOutlineNode;
  /** 相对父级的层级：直接子标题为 1，孙标题为 2，依此类推 */
  depth: number;
};

/**
 * 把一个父级下面的整棵子树摊平成浮层里的行序列（先父后子、同层按正文顺序）。
 *
 * 浮层里没有折叠箭头，层级只能靠缩进表达，所以每一行都带上它相对父级的层级；
 * 只摊子标题——父级那一行由调用方单独渲染（字号更重、可点入这一节）。
 *
 * @param nodes 父级节点的子标题
 * @param depth 起始层级（从 1 开始，递归时逐层加一）
 * @returns 按渲染顺序排好的行
 */
export const listSubtreeRows = (
  nodes: MarkdownOutlineNode[],
  depth = 1,
): OutlineSubtreeRow[] =>
  nodes.flatMap((node) => [
    { depth, node },
    ...listSubtreeRows(node.children, depth + 1),
  ]);
