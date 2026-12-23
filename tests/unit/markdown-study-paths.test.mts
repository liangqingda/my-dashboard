import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { remarkWikilinks } from '../../src/components/file-preview/FreeMarkdown/utils/links.ts';

type Node = {
  type: string;
  value?: string;
  url?: string;
  children?: Node[];
};

/** 造一棵「段落里一个标准 Markdown 链接」的最小 mdast 树 */
const paragraphOfLink = (label: string, url: string): Node => ({
  type: 'root',
  children: [
    {
      type: 'paragraph',
      children: [{ type: 'link', url, children: [{ type: 'text', value: label }] }],
    },
  ],
});

/** 跑一遍插件，返回段落里的子节点 */
const split = (label: string, url: string): Node[] =>
  (remarkWikilinks()(paragraphOfLink(label, url)) as Node).children![0].children!;

describe('学习笔记索引链接：[标题](study/…/xxx.md) 转内部链接，标题保留', () => {
  it('中文目录与文件名也转成链接，URL 编码、显示标题原样保留', () => {
    const [node] = split('创建表', 'study/database/表/创建表.md');

    assert.equal(node.type, 'link');
    assert.equal(
      node.url,
      `note://${encodeURIComponent('study/database/表/创建表.md')}`,
    );
    assert.equal(node.children?.[0].value, '创建表');
  });

  it('点回来解码能还原原始路径', () => {
    const [node] = split(
      'ALTER TABLE 与重写',
      'study/database/表/ALTER-TABLE与重写.md',
    );

    assert.equal(
      decodeURIComponent(node.url!.slice('note://'.length)),
      'study/database/表/ALTER-TABLE与重写.md',
    );
  });

  it('语法讲解目录链接保留仓库相对路径', () => {
    const path = 'grammar/时态与体/过去时/一般过去时.md';
    const [node] = split('一般过去时', path);

    assert.equal(node.url, `note://${encodeURIComponent(path)}`);
  });

  it('其它相对链接不动，仍按外链开新标签', () => {
    for (const url of ['../notes/x.md', './x.md']) {
      const [node] = split('x', url);

      assert.equal(node.type, 'link', url);
      assert.equal(node.url, url, url);
    }
  });

  it('外链不动', () => {
    const [node] = split('PG 文档', 'https://www.postgresql.org/docs/18/');

    assert.equal(node.url, 'https://www.postgresql.org/docs/18/');
  });
});
