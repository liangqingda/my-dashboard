import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  shelfStepEntries,
  shelfStepTarget,
} from '../../src/shelf/utils/shelf-window-target.ts';

type Kind = 'image-preview' | 'video-preview' | 'markdown-preview';

type Fixture = readonly [id: string, page: string, relativePath: string];

/** 只造切换范围认的三个字段：页面、仓库相对路径（文件夹链由它推）、种类 */
const entriesOf = (rows: readonly Fixture[]) =>
  rows.map(([id, page, relativePath]) => ({
    id,
    kind: 'markdown-preview' as Kind,
    page,
    snapshot: { relativePath },
  })) as unknown as readonly { id: string }[];

/** 架里的先后就是架条上的先后 */
const entries = entriesOf([
  /* 同一页面、同一文件夹：语法 > 句子基础 > 句子成分 —— a、b 同组 */
  ['a', '/english/grammar', 'grammar/句子基础/句子成分/找出主语和谓语.md'],
  ['b', '/english/grammar', 'grammar/句子基础/句子成分/实体与关系.md'],
  /* 同一页面、另一层文件夹 —— 另一组 */
  ['c', '/english/grammar', 'grammar/句子基础/主谓宾/c.md'],
  /* 另一个页面 —— 又是另一组 */
  ['d', '/tech/study', 'study/python/运行与项目环境/目录.md'],
]);

describe('架窗「上一个 / 下一个」的切换范围', () => {
  it('全部：跨组照整条置物架走，末条的下一条回到首条', () => {
    assert.equal(shelfStepTarget(entries, 'b', 'b', 1, 'all')?.id, 'c');
    assert.equal(shelfStepTarget(entries, 'd', 'd', 1, 'all')?.id, 'a');
  });

  it('组内：只在置物架页上同一段（同页面、同文件夹链）里绕，不跨到下一组', () => {
    assert.equal(shelfStepTarget(entries, 'a', 'a', 1, 'group')?.id, 'b');
    assert.equal(shelfStepTarget(entries, 'b', 'b', 1, 'group')?.id, 'a');
    assert.equal(shelfStepTarget(entries, 'a', 'a', -1, 'group')?.id, 'b');
  });

  it('组内：组里只剩这一条就没有可切的，交给按键放行', () => {
    assert.equal(shelfStepTarget(entries, 'c', 'c', 1, 'group'), undefined);
    assert.equal(shelfStepTarget(entries, 'd', 'd', -1, 'group'), undefined);
  });

  it('窗里翻到架外内容：按它挂着那颗图标认组，不按架外那条算', () => {
    assert.equal(shelfStepTarget(entries, 'outside', 'a', 1, 'group')?.id, 'b');
    assert.equal(shelfStepTarget(entries, 'outside', 'c', 1, 'group'), undefined);
  });

  it('格位认不出来（架里已经没有它）时两边都不动作', () => {
    assert.equal(shelfStepTarget(entries, 'gone', null, 1, 'all'), undefined);
    assert.equal(shelfStepTarget(entries, 'gone', null, 1, 'group'), undefined);
  });
});

describe('架窗 header 计数读的那份格子', () => {
  it('全部：数整条置物架，位置就是它在架里的第几格', () => {
    const shelf = shelfStepEntries(entries, 'c', 'c', 'all');

    assert.equal(shelf.entries.length, 4);
    assert.equal(shelf.index, 2);
  });

  it('组内：只数同一段来源那几条，位置换成组内第几格', () => {
    const shelf = shelfStepEntries(entries, 'b', 'b', 'group');

    assert.equal(shelf.entries.length, 2);
    assert.equal(shelf.index, 1);
  });

  it('认不出格位时给空份、-1：调用方据此退回内容自己的翻篇', () => {
    const shelf = shelfStepEntries(entries, 'gone', null, 'group');

    assert.deepEqual(shelf.entries, []);
    assert.equal(shelf.index, -1);
  });
});
