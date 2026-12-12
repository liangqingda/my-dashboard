import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  filterGovJobMarkdown,
  listPreviewSections,
} from '../../src/pages/GovJobNotes/utils/filter-markdown.ts';

const NOTE = `# 增长率分母怎么选

## 1. 考什么

问的是「比谁增长」，先定基期。

### 第 1 题

2024 年比 2023 年增长多少？

## 2. 怎么算

分母取基期量，别取现期。

## 3. 资料链接

- 国家统计局

## 1. 考什么

同名小节第二次出现。
`;

/** 一轮练习记录：同名 `## 🧪 本轮习题` 会出现多次 */
const PRACTICE = `# 第 1 轮

### 本轮信息

- 得分：2 / 3

## 🧪 本轮习题

### 1. 只有…才…

题干一。

# 第 2 轮

## 🧪 本轮习题

题干二。
`;

describe('公考预览筛选：范围档', () => {
  it('按出现顺序取二级标题，同名合并', () => {
    assert.deepEqual(listPreviewSections(NOTE), [
      '1. 考什么',
      '2. 怎么算',
      '3. 资料链接',
    ]);
    assert.deepEqual(listPreviewSections(PRACTICE), ['🧪 本轮习题']);
  });

  it('标题里的行内锚点不算进档名', () => {
    const marked = '## 🧪 本轮习题 <a id="practice-1"></a>\n\n题干。\n';

    assert.deepEqual(listPreviewSections(marked), ['🧪 本轮习题']);
  });

  it('代码围栏里的 `##` 不是小节', () => {
    const fenced = '## 1. 考什么\n\n```md\n## 不是标题\n```\n\n## 2. 怎么算\n';

    assert.deepEqual(listPreviewSections(fenced), ['1. 考什么', '2. 怎么算']);
  });

  it('没有二级标题时只有「全部」可选', () => {
    assert.deepEqual(listPreviewSections('# 只有一级标题\n\n正文。\n'), []);
  });
});

describe('公考预览筛选：裁正文', () => {
  it('无条件时原样返回（保留原文最后一行空行）', () => {
    assert.equal(filterGovJobMarkdown(NOTE, { keyword: '', scope: 'all' }), NOTE);
  });

  it('选某一节：留该节正文与子标题，祖先只留标题，其它节正文不出现', () => {
    const filtered = filterGovJobMarkdown(NOTE, {
      keyword: '',
      scope: '1. 考什么',
    });

    assert.match(filtered, /^# 增长率分母怎么选/u);
    assert.match(filtered, /## 1\. 考什么/u);
    assert.match(filtered, /### 第 1 题/u);
    assert.match(filtered, /2024 年比 2023 年增长多少/u);
    assert.doesNotMatch(filtered, /分母取基期量/u);
    assert.doesNotMatch(filtered, /国家统计局/u);
    // 同名小节合并：两处「1. 考什么」的正文都留下
    assert.match(filtered, /同名小节第二次出现/u);
  });

  it('练习记录选「本轮习题」：跨轮都留下，轮次标题只出标题行', () => {
    const filtered = filterGovJobMarkdown(PRACTICE, {
      keyword: '',
      scope: '🧪 本轮习题',
    });

    assert.match(filtered, /# 第 1 轮/u);
    assert.match(filtered, /# 第 2 轮/u);
    assert.match(filtered, /题干一/u);
    assert.match(filtered, /题干二/u);
    assert.doesNotMatch(filtered, /得分：2 \/ 3/u);
  });

  it('关键词按块匹配，命中块的祖先只留标题', () => {
    const filtered = filterGovJobMarkdown(NOTE, {
      keyword: '基期量',
      scope: 'all',
    });

    assert.match(filtered, /## 2\. 怎么算/u);
    assert.match(filtered, /分母取基期量/u);
    assert.doesNotMatch(filtered, /问的是「比谁增长」/u);
    assert.doesNotMatch(filtered, /国家统计局/u);
  });

  it('范围与关键词叠加：范围外即使命中关键词也不留', () => {
    const filtered = filterGovJobMarkdown(NOTE, {
      keyword: '国家统计局',
      scope: '2. 怎么算',
    });

    assert.equal(filtered, '');
  });

  it('关键词不区分大小写', () => {
    const english = '## 1. 公式\n\nGDP = 总量 / 人数\n';

    assert.match(
      filterGovJobMarkdown(english, { keyword: 'gdp', scope: 'all' }),
      /GDP = 总量/u,
    );
  });
});