import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { openLinksInNewTab } from '../../src/components/file-preview/FreeMarkdown/utils/links.ts';

type Node = {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

/** 造一个树根，把给定的元素挂上去 */
const treeOf = (...children: Node[]): Node => ({ type: 'root', children });

/** 造一个 `<a href>` 元素 */
const anchorOf = (href?: string, extra: Record<string, unknown> = {}): Node => ({
  type: 'element',
  tagName: 'a',
  properties: href === undefined ? { ...extra } : { href, ...extra },
  children: [{ type: 'text' }],
});

/** 跑一遍插件，返回它改过的树（不改入参，是复制出来的新树） */
const applyTo = (tree: Node): Node => openLinksInNewTab()(tree) as Node;

describe('正文链接：一律在浏览器新标签打开', () => {
  it('外链补上 target 与 rel', () => {
    const [link] = applyTo(treeOf(anchorOf('https://www.postgresql.org/docs/18/'))).children!;

    assert.equal(link.properties?.target, '_blank');
    assert.deepEqual(link.properties?.rel, ['noopener', 'noreferrer']);
  });

  it('相对路径与 mailto 一样开新标签（不再把 dashboard 自己导航走）', () => {
    for (const href of ['../notes/x.md', './x.md', 'mailto:a@b.com']) {
      const [link] = applyTo(treeOf(anchorOf(href))).children!;

      assert.equal(link.properties?.target, '_blank', href);
    }
  });

  it('同文档锚点留在本页：弹窗里的跳转与子区域预览都靠它', () => {
    const [link] = applyTo(treeOf(anchorOf('#%E7%BB%83%E4%B9%A0'))).children!;

    assert.equal(link.properties?.target, undefined);
    assert.equal(link.properties?.rel, undefined);
  });

  it('锚点定义 `<a id>` 没有 href，不补 target', () => {
    const definition: Node = {
      type: 'element',
      tagName: 'a',
      properties: { id: 'x' },
    };
    const [kept] = applyTo(treeOf(definition)).children!;

    assert.equal(kept.properties?.target, undefined);
    assert.equal(kept.properties?.id, 'x');
  });

  it('行内 HTML 自己写的 target 也覆盖成一条口径', () => {
    const [link] = applyTo(treeOf(anchorOf('https://example.com', { target: '_self' }))).children!;

    assert.equal(link.properties?.target, '_blank');
  });

  it('嵌在别的元素里的链接同样处理，非 a 元素不碰', () => {
    const emphasis: Node = {
      type: 'element',
      tagName: 'strong',
      children: [anchorOf('https://example.com')],
    };
    const [host] = applyTo(treeOf(emphasis)).children!;

    assert.equal(host.properties?.target, undefined);
    assert.equal(host.children?.[0].properties?.target, '_blank');
  });

  it('不改入参：原文那棵树一个对象都不动', () => {
    const link = anchorOf('https://example.com');
    const tree = treeOf(link);
    const next = applyTo(tree);

    assert.equal(link.properties?.target, undefined);
    assert.notEqual(next.children?.[0], link);
  });
});