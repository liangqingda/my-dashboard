import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  codeBlockLabel,
  countCodeLines,
  lineNumberText,
  readLanguageToken,
} from '../../src/components/modals/MarkdownPreviewModal/ProseCode/utils.ts';

describe('代码块围栏语言 token', () => {
  it('从 className 里取 language- 那一段', () => {
    assert.equal(readLanguageToken('language-ts hljs'), 'ts');
    assert.equal(readLanguageToken('hljs language-sql'), 'sql');
  });

  it('没写语言返回 null', () => {
    assert.equal(readLanguageToken(undefined), null);
    assert.equal(readLanguageToken(''), null);
    assert.equal(readLanguageToken('hljs'), null);
  });
});

describe('代码块行数', () => {
  it('剥掉围栏自带的收尾换行再数行', () => {
    assert.equal(countCodeLines('const a = 1;\n'), 1);
    assert.equal(countCodeLines('a\nb\nc\n'), 3);
  });

  it('没有收尾换行时按实际行数算', () => {
    assert.equal(countCodeLines('a\nb'), 2);
  });

  it('空块按 1 行算', () => {
    assert.equal(countCodeLines(''), 1);
  });
});

describe('行号槽文本', () => {
  it('每行一个数字、行间用换行分隔', () => {
    assert.equal(lineNumberText(1), '1');
    assert.equal(lineNumberText(3), '1\n2\n3');
  });
});

describe('代码块语言角标', () => {
  it('登记过的语言给规范角标文案', () => {
    assert.deepEqual(codeBlockLabel('ts'), { label: 'TypeScript', unsupported: false });
    assert.deepEqual(codeBlockLabel('sql'), { label: 'SQL', unsupported: false });
    assert.deepEqual(codeBlockLabel('txt'), { label: '纯文本', unsupported: false });
  });

  it('没登记的语言原样显示 token 并标注未支持', () => {
    assert.deepEqual(codeBlockLabel('go'), { label: 'go', unsupported: true });
  });

  it('没写语言不给角标', () => {
    assert.deepEqual(codeBlockLabel(null), { label: null, unsupported: false });
  });
});
