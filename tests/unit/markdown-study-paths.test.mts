import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { remarkWikilinks } from '../../src/components/file-preview/FreeMarkdown/utils.ts';

type Node = {
  type: string;
  value?: string;
  url?: string;
  children?: Node[];
};

/** 造一棵「段落里一个行内代码」的最小 mdast 树 */
const paragraphOfCode = (value: string): Node => ({
  type: 'root',
  children: [{ type: 'paragraph', children: [{ type: 'inlineCode', value }] }],
});

/** 跑一遍插件，返回段落里的子节点 */
const split = (value: string): Node[] =>
  (remarkWikilinks()(paragraphOfCode(value)) as Node).children![0].children!;

describe('学习笔记索引路径：study/…/xxx.md 行内代码转内部链接', () => {
  it('中文目录与文件名也转成链接，URL 编码、显示文字保留原文', () => {
    const [node] = split('study/database/表/创建表.md');

    assert.equal(node.type, 'link');
    assert.equal(node.url, `note://${encodeURIComponent('study/database/表/创建表.md')}`);
    assert.equal(node.children?.[0].value, 'study/database/表/创建表.md');
  });

  it('点回来解码能还原原始路径', () => {
    const [node] = split('study/database/表/ALTER-TABLE与重写.md');

    assert.equal(
      decodeURIComponent(node.url!.slice('note://'.length)),
      'study/database/表/ALTER-TABLE与重写.md',
    );
  });

  it('不是 study 路径的行内代码不动', () => {
    for (const value of ['npm run test', 'notes/backend/deadline.md', 'study/database/表']) {
      const [node] = split(value);

      assert.equal(node.type, 'inlineCode', value);
      assert.equal(node.value, value, value);
    }
  });
});
