import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { highlightCodeBlocks, isCodeLanguageRegistered } from '../../src/components/file-preview/FreeMarkdown/utils/syntax-highlight.ts';

/** 造一棵最小的渲染树：`pre > code`，`language-*` 由调用方决定 */
type TestNode = {
  children?: TestNode[];
  properties?: Record<string, unknown>;
  tagName?: string;
  type: string;
  value?: string;
};

const codeBlock = (className: string | null, text: string): TestNode => ({
  type: 'root',
  children: [
    {
      type: 'element',
      tagName: 'pre',
      properties: {},
      children: [
        {
          type: 'element',
          tagName: 'code',
          properties: className === null ? {} : { className: [className] },
          children: [{ type: 'text', value: text }],
        },
      ],
    },
  ],
});

/** 取 `pre > code` 这一层 */
const pickCode = (tree: TestNode): TestNode =>
  (tree.children?.[0]?.children?.[0] ?? { type: 'element' }) as TestNode;

/** 收集 code 里所有 token class */
const tokenClasses = (code: TestNode): string[] =>
  (code.children ?? []).flatMap((child) =>
    Array.isArray(child.properties?.className)
      ? (child.properties.className as string[])
      : [],
  );

describe('代码块语法着色', () => {
  it('认识的围栏语言拆成 hljs token', () => {
    const tree = codeBlock('language-ts', 'const answer: number = 1;');

    highlightCodeBlocks(tree);

    const code = pickCode(tree);

    assert.ok(tokenClasses(code).includes('hljs-keyword'));
    assert.ok(tokenClasses(code).includes('hljs-number'));
    assert.ok(
      Array.isArray(code.properties?.className) &&
        code.properties.className.includes('hljs'),
    );
  });

  it('短写别名按 grammar 的 aliases 认', () => {
    const tree = codeBlock('language-sh', 'echo "$HOME"');

    highlightCodeBlocks(tree);

    assert.ok(tokenClasses(pickCode(tree)).length > 0);
  });

  it('没登记的语言原样保留，不猜语言', () => {
    const tree = codeBlock('language-lua', 'local a = 1');
    const before = JSON.stringify(tree);

    highlightCodeBlocks(tree);

    assert.equal(JSON.stringify(tree), before);
  });

  it('没写语言的块不动', () => {
    const tree = codeBlock(null, 'plain text');
    const before = JSON.stringify(tree);

    highlightCodeBlocks(tree);

    assert.equal(JSON.stringify(tree), before);
  });
});

describe('围栏语言是否登记过', () => {
  it('规范名与 grammar 自带的 short 写都认', () => {
    assert.equal(isCodeLanguageRegistered('sql'), true);
    assert.equal(isCodeLanguageRegistered('ts'), true);
    assert.equal(isCodeLanguageRegistered('tsx'), true);
    assert.equal(isCodeLanguageRegistered('sh'), true);
    assert.equal(isCodeLanguageRegistered('yml'), true);
  });

  it('没登记的语言判 false，与着色同一条判断', () => {
    assert.equal(isCodeLanguageRegistered('go'), false);
    assert.equal(isCodeLanguageRegistered('lua'), false);
  });
});
