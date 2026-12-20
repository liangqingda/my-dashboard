import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { remarkWikilinks } from '../../src/components/file-preview/FreeMarkdown/utils/links.ts';

type Node = {
  type: string;
  value?: string;
  url?: string;
  children?: Node[];
};

/** 造一棵「一个段落里一段文字」的最小 mdast 树 */
const paragraphOf = (value: string): Node => ({
  type: 'root',
  children: [{ type: 'paragraph', children: [{ type: 'text', value }] }],
});

/** 跑一遍插件，返回段落里的子节点 */
const split = (value: string): Node[] =>
  (remarkWikilinks()(paragraphOf(value)) as Node).children![0].children!;

describe('正文双链：[[分类:slug|原文]] 拆成内部链接', () => {
  it('子目录 id（带 /）也拆得开', () => {
    const nodes = split('见 [[database:explain/heap-page-layout|堆页]]。');

    assert.deepEqual(
      nodes.map((node) => node.type),
      ['text', 'link', 'text'],
    );
    assert.equal(nodes[1].url, 'note://database:explain/heap-page-layout');
    assert.equal(nodes[1].children?.[0].value, '堆页');
  });

  it('不带子目录的 id 与省略显示文字的老写法都不变', () => {
    for (const [source, target, label] of [
      ['[[backend:deadline-budget-not-per-attempt-timeout|总预算]]', 'backend:deadline-budget-not-per-attempt-timeout', '总预算'],
      ['[[network:tls-incomplete-chain-node]]', 'network:tls-incomplete-chain-node', 'network:tls-incomplete-chain-node'],
    ]) {
      const nodes = split(source);

      assert.equal(nodes[0].url, `note://${target}`, source);
      assert.equal(nodes[0].children?.[0].value, label, source);
    }
  });

  it('表格里的 \\| 也认，显示文字不带反斜杠', () => {
    const nodes = split('| [[database:explain/toast-storage\\|TOAST]] |');

    assert.equal(nodes[1].url, 'note://database:explain/toast-storage');
    assert.equal(nodes[1].children?.[0].value, 'TOAST');
  });

  it('普通文本不碰', () => {
    const nodes = split('没有双链的一段话');

    assert.deepEqual(nodes, [{ type: 'text', value: '没有双链的一段话' }]);
  });
});
