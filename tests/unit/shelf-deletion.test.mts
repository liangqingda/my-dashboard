import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shelfEntryIdsOfDeletedContent } from '../../src/shelf/utils/shelf-deletion.ts';
import type { ShelfEntry } from '../../src/shelf/types.ts';

/** 造一条最小架条目：只有 id / 种类 / 快照参与匹配 */
const entry = (
  id: string,
  kind: ShelfEntry['kind'],
  snapshot: ShelfEntry['snapshot'],
): ShelfEntry => ({
  id,
  kind,
  page: '/',
  title: id,
  createdAt: 0,
  snapshot,
}) as ShelfEntry;

describe('删除源头时摘条目', () => {
  it('删笔记带走它的整篇预览', () => {
    const entries = [
      entry('markdown-preview:english-review-notes:notes/a.md', 'markdown-preview', {
        title: 'a.md',
        storageScope: 'english-review-notes',
        relativePath: 'notes/a.md',
      }),
      entry('markdown-preview:english-review-notes:notes/b.md', 'markdown-preview', {
        title: 'b.md',
        storageScope: 'english-review-notes',
        relativePath: 'notes/b.md',
      }),
      entry('record-detail:r-1', 'record-detail', { recordId: 'r-1', title: '记录' }),
    ];

    assert.deepEqual(
      shelfEntryIdsOfDeletedContent(entries, { kind: 'note', noteTitle: 'a.md' }),
      ['markdown-preview:english-review-notes:notes/a.md'],
    );
  });

  it('删记录只带走同一个 recordId', () => {
    const entries = [
      entry('record-detail:r-1', 'record-detail', { recordId: 'r-1', title: '记录一' }),
      entry('record-detail:r-2', 'record-detail', { recordId: 'r-2', title: '记录二' }),
    ];

    assert.deepEqual(
      shelfEntryIdsOfDeletedContent(entries, { kind: 'record', recordId: 'r-1' }),
      ['record-detail:r-1'],
    );
  });

  it('删文件带走同路径条目，删文件夹按前缀带走子树', () => {
    const entries = [
      entry('image-preview:files:/Volumes/a.png', 'image-preview', {
        activeId: '/Volumes/a.png',
        storageScope: 'files',
        items: [{ id: '/Volumes/a.png' }],
      }),
      entry('video-preview:files:/Volumes/clips/b.mp4', 'video-preview', {
        activeId: '/Volumes/clips/b.mp4',
        storageScope: 'files',
        items: [{ id: '/Volumes/clips/b.mp4' }],
      }),
      entry('image-preview:files:/Volumes/clips/deep/c.png', 'image-preview', {
        activeId: '/Volumes/clips/deep/c.png',
        storageScope: 'files',
        items: [{ id: '/Volumes/clips/deep/c.png' }],
      }),
    ];

    assert.deepEqual(
      shelfEntryIdsOfDeletedContent(entries, { kind: 'media', path: '/Volumes/a.png' }),
      ['image-preview:files:/Volumes/a.png'],
    );

    assert.deepEqual(
      shelfEntryIdsOfDeletedContent(entries, { kind: 'media', path: '/Volumes/clips' }),
      [
        'video-preview:files:/Volumes/clips/b.mp4',
        'image-preview:files:/Volumes/clips/deep/c.png',
      ],
    );
  });
});
