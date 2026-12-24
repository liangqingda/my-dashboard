import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { orderSections } from '../../src/components/panels/CollectionGrid/utils/group-entries.ts';

type Section = { key: string; label: string; count: number };

const folder: Section = { count: 3, key: 'folder', label: '文件夹' };
const markdown: Section = { count: 8, key: 'markdown', label: 'Markdown' };

const keysOf = (sections: readonly Section[]): string[] =>
  sections.map((section) => section.key);

describe('分组段先后', () => {
  it('默认档把文件夹段放在最上', () => {
    assert.deepEqual(keysOf(orderSections(folder, [markdown], 'folders-first')), [
      'folder',
      'markdown',
    ]);
  });

  it('entries-first 时条目段全在前、文件夹段垫底', () => {
    const note: Section = { count: 2, key: 'note', label: '笔记' };

    assert.deepEqual(
      keysOf(orderSections(folder, [markdown, note], 'entries-first')),
      ['markdown', 'note', 'folder'],
    );
  });

  it('这一层没有文件夹时只铺条目段，不补空段', () => {
    assert.deepEqual(keysOf(orderSections(null, [markdown], 'entries-first')), [
      'markdown',
    ]);
    assert.deepEqual(keysOf(orderSections(null, [markdown], 'folders-first')), [
      'markdown',
    ]);
  });

  it('不改传入的段数组', () => {
    const entries = [markdown];

    orderSections(folder, entries, 'entries-first');
    assert.deepEqual(keysOf(entries), ['markdown']);
  });
});
