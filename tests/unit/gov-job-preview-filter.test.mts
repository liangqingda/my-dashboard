import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  filterGovJobMarkdown,
  hasQuestionBlocks,
  listPreviewSections,
  previewSectionLabel,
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

  it('练习记录的小节档显示为「练习历史」，其余档名照标题', () => {
    assert.equal(previewSectionLabel('🧪 本轮习题'), '练习历史');
    assert.equal(previewSectionLabel('1. 考什么'), '1. 考什么');
  });

  it('没有二级标题时只有「全部」可选', () => {
    assert.deepEqual(listPreviewSections('# 只有一级标题\n\n正文。\n'), []);
  });
});


/** 一轮带判定的练习：错题档只留 ❌ 那一题，得分表始终留下 */
const ROUND = `# 🗓 2026-12-12 09:04 · 练习

<table>
<tr><td>本轮得分</td><td>1/3</td></tr>
<tr><td>题量与错题</td><td>3 题 · 错 1 题</td></tr>
</table>

## 🧪 本轮习题

### 1. 定义判断

**判定**：✅ 正确

### 2. 逻辑判断

**判定**：❌ 错误（正确答案 C）

### 3. 类比推理

只写了讲解，没有判定。
`;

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

describe('公考预览筛选：只看错题', () => {
  it('只留判定不是 ✅ 的题目块', () => {
    const filtered = filterGovJobMarkdown(ROUND, {
      keyword: '',
      scope: 'wrong',
    });

    assert.match(filtered, /### 2\. 逻辑判断/u);
    assert.match(filtered, /正确答案 C/u);
    assert.doesNotMatch(filtered, /### 1\. 定义判断/u);
    // 没写判定的不算错题
    assert.doesNotMatch(filtered, /### 3\. 类比推理/u);
  });

  it('每轮开头的得分表跟着一级标题留下', () => {
    const filtered = filterGovJobMarkdown(ROUND, {
      keyword: '',
      scope: 'wrong',
    });

    assert.match(filtered, /# 🗓 2026-12-12 09:04 · 练习/u);
    assert.match(filtered, /本轮得分/u);
    assert.match(filtered, /3 题 · 错 1 题/u);
  });

  it('没有错题时返回空串，交给弹窗提示', () => {
    assert.equal(
      filterGovJobMarkdown(NOTE, { keyword: '', scope: 'wrong' }),
      '',
    );
  });

  it('看练习历史：只留文档标题与各轮链接，不铺开轮次与题目', () => {
    const doc = `# 📒 判断推理练习记录

按轮次倒序记录，新一轮在上。

练习历史：

<!-- practice-index -->
- [2026-12-12 09:04 · 练习（3/5）](#practice-2026-12-12-0904)
<!-- /practice-index -->

${ROUND}`;
    const filtered = filterGovJobMarkdown(doc, {
      keyword: '',
      scope: 'history',
    });

    assert.match(filtered, /# 📒 判断推理练习记录/u);
    assert.match(filtered, /练习历史/u);
    assert.match(filtered, /2026-12-12 09:04 · 练习（3\/5）/u);
    assert.doesNotMatch(filtered, /本轮得分/u);
    assert.doesNotMatch(filtered, /### 1\. 定义判断/u);
    assert.doesNotMatch(filtered, /按轮次倒序记录/u);
  });

  it('没有练习历史的文档，这一档返回空串', () => {
    assert.equal(
      filterGovJobMarkdown(ROUND, { keyword: '', scope: 'history' }),
      '',
    );
  });

  it('有没有题目块决定子区域预览露不露「只看错题」', () => {
    assert.equal(hasQuestionBlocks(ROUND), true);
    assert.equal(hasQuestionBlocks('## 1. 考什么\n\n只有讲解。\n'), false);
  });
});
