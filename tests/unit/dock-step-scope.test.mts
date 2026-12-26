import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  dockStepShelf,
  dockStepTarget,
} from '../../src/dock/utils/dock-window-target.ts';

type Kind = 'image-preview' | 'video-preview' | 'markdown-preview';

/** 只造 id / kind：切换范围只认这两个字段，其余与这条判据无关 */
const entriesOf = (pairs: readonly (readonly [string, Kind])[]) =>
  pairs.map(([id, kind]) => ({ id, kind })) as unknown as readonly {
    id: string;
    kind: Kind;
  }[];

/** 坞里的先后就是坞条上的先后：同类挨在一起 */
const entries = entriesOf([
  ['a', 'image-preview'],
  ['b', 'image-preview'],
  ['c', 'video-preview'],
  ['d', 'markdown-preview'],
]);

describe('坞窗「上一个 / 下一个」的切换范围', () => {
  it('全部：跨组照整条程序坞走，末条的下一条回到首条', () => {
    assert.equal(dockStepTarget(entries, 'b', 'b', 1, 'all')?.id, 'c');
    assert.equal(dockStepTarget(entries, 'd', 'd', 1, 'all')?.id, 'a');
  });

  it('组内：只在同一种窗口那一组里绕，不跨到下一组', () => {
    assert.equal(dockStepTarget(entries, 'a', 'a', 1, 'group')?.id, 'b');
    assert.equal(dockStepTarget(entries, 'b', 'b', 1, 'group')?.id, 'a');
    assert.equal(dockStepTarget(entries, 'a', 'a', -1, 'group')?.id, 'b');
  });

  it('组内：组里只剩这一条就没有可切的，交给按键放行', () => {
    assert.equal(dockStepTarget(entries, 'c', 'c', 1, 'group'), undefined);
    assert.equal(dockStepTarget(entries, 'c', 'c', -1, 'group'), undefined);
  });

  it('窗里翻到坞外内容：按它挂着那颗图标认组，不按坞外那条算', () => {
    assert.equal(dockStepTarget(entries, 'outside', 'a', 1, 'group')?.id, 'b');
    assert.equal(dockStepTarget(entries, 'outside', 'c', 1, 'group'), undefined);
  });

  it('格位认不出来（坞里已经没有它）时两边都不动作', () => {
    assert.equal(dockStepTarget(entries, 'gone', null, 1, 'all'), undefined);
    assert.equal(dockStepTarget(entries, 'gone', null, 1, 'group'), undefined);
  });
});

describe('坞窗 header 计数读的那份格子', () => {
  it('全部：数整条程序坞，位置就是它在坞里的第几格', () => {
    const shelf = dockStepShelf(entries, 'c', 'c', 'all');

    assert.equal(shelf.entries.length, 4);
    assert.equal(shelf.index, 2);
  });

  it('组内：只数同类窗口，位置换成组内第几格', () => {
    const shelf = dockStepShelf(entries, 'b', 'b', 'group');

    assert.equal(shelf.entries.length, 2);
    assert.equal(shelf.index, 1);
  });

  it('认不出格位时给空份、-1：调用方据此退回内容自己的翻篇', () => {
    const shelf = dockStepShelf(entries, 'gone', null, 'group');

    assert.deepEqual(shelf.entries, []);
    assert.equal(shelf.index, -1);
  });
});
