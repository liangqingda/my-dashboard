import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dockEntryIdsOfDeletedContent } from '../../src/dock/utils/dock-deletion.ts';
import type { DockEntry } from '../../src/dock/types.ts';

/** 造一条最小坞条目：只有 id / 种类 / 快照参与匹配 */
const entry = (
  id: string,
  kind: DockEntry['kind'],
  snapshot: DockEntry['snapshot'],
): DockEntry => ({
  id,
  kind,
  page: '/',
  title: id,
  createdAt: 0,
  snapshot,
}) as DockEntry;

describe('删除源头时摘条目', () => {
  it('删笔记带走整篇预览与它的子区块', () => {
    const entries = [
      entry('markdown-preview:english-notes:learning-record-notes/a.md', 'markdown-preview', {
        title: 'a.md',
        storageScope: 'english-notes',
        relativePath: 'learning-record-notes/a.md',
      }),
      entry('markdown-section:anchor:english-notes:a.md:h1', 'markdown-section', {
        noteTitle: 'a.md',
        storageScope: 'english-notes',
        variant: 'anchor',
        blockKey: 'h1',
        scope: 'all',
        sectionTitle: '标题',
      }),
      entry('markdown-preview:english-notes:learning-record-notes/b.md', 'markdown-preview', {
        title: 'b.md',
        storageScope: 'english-notes',
        relativePath: 'learning-record-notes/b.md',
      }),
      entry('record-detail:r-1', 'record-detail', { recordId: 'r-1', title: '记录' }),
    ];

    assert.deepEqual(
      dockEntryIdsOfDeletedContent(entries, { kind: 'note', noteTitle: 'a.md' }),
      [
        'markdown-preview:english-notes:learning-record-notes/a.md',
        'markdown-section:anchor:english-notes:a.md:h1',
      ],
    );
  });

  it('删记录只带走同一个 recordId', () => {
    const entries = [
      entry('record-detail:r-1', 'record-detail', { recordId: 'r-1', title: '记录一' }),
      entry('record-detail:r-2', 'record-detail', { recordId: 'r-2', title: '记录二' }),
    ];

    assert.deepEqual(
      dockEntryIdsOfDeletedContent(entries, { kind: 'record', recordId: 'r-1' }),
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
      dockEntryIdsOfDeletedContent(entries, { kind: 'media', path: '/Volumes/a.png' }),
      ['image-preview:files:/Volumes/a.png'],
    );

    assert.deepEqual(
      dockEntryIdsOfDeletedContent(entries, { kind: 'media', path: '/Volumes/clips' }),
      [
        'video-preview:files:/Volumes/clips/b.mp4',
        'image-preview:files:/Volumes/clips/deep/c.png',
      ],
    );
  });
});
