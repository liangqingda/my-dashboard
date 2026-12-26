import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DockEntry } from '../../src/dock/types.ts';
import { dockGroupTrail } from '../../src/pages/Dock/utils.ts';

/** 段名序列：断言只看「这一段叫什么」，键与落点另外单点验 */
const labelsOf = (entry: DockEntry): string[] =>
  dockGroupTrail(entry).map(({ label }) => label);

/** 文件页收进来的图片：快照里只有绝对路径 */
const imageEntry = (activeId: string, storageScope = 'files'): DockEntry => ({
  createdAt: 1,
  id: `image:${activeId}`,
  kind: 'image-preview',
  page: '/files',
  snapshot: { activeId, items: [{ id: activeId }], storageScope },
  title: 'a.png',
});

describe('程序坞页的分组路径', () => {
  it('文件页的图片按所在目录分段，主目录那一段省掉', () => {
    const trail = dockGroupTrail(imageEntry('/Users/lqd/Downloads/Images/a.png'));

    assert.deepEqual(
      trail.map(({ label }) => label),
      ['文件', 'Downloads', 'Images'],
    );
  });

  it('文件页文件夹段的落点是目录参数：点它进文件页那一层', () => {
    const trail = dockGroupTrail(imageEntry('/Users/lqd/Downloads/Images/a.png'));

    assert.equal(trail[1]?.to, '/files?dir=/Users/lqd/Downloads');
    assert.equal(trail[2]?.to, '/files?dir=/Users/lqd/Downloads/Images');
  });

  it('主目录根上的文件只有页面段：没有目录可分段', () => {
    assert.deepEqual(labelsOf(imageEntry('/Users/lqd/a.png')), ['文件']);
  });

  it('外接卷保留卷名：别的盘上的目录才看得出归属', () => {
    assert.deepEqual(
      labelsOf(imageEntry('/Volumes/Backup/Photos/a.png')),
      ['文件', 'Backup', 'Photos'],
    );
  });

  it('别的页收进来的图不按机器目录分组', () => {
    assert.deepEqual(labelsOf(imageEntry('/Users/lqd/Downloads/a.png', 'study')), [
      '文件',
    ]);
  });

  it('笔记篇取仓库相对路径，去掉内容根与文件名', () => {
    const entry: DockEntry = {
      createdAt: 1,
      id: 'note:1',
      kind: 'markdown-preview',
      page: '/tech/study',
      snapshot: {
        relativePath: 'study/python/运行与项目环境/目录.md',
        storageScope: 'study',
        title: '目录',
        trailKeys: ['category:python', 'category:python/运行与项目环境'],
      },
      title: '目录',
    };

    assert.deepEqual(labelsOf(entry), [
      '技术',
      '笔记',
      'python',
      '运行与项目环境',
    ]);
  });

  it('没有路径的条目只分组到页面', () => {
    const entry: DockEntry = {
      createdAt: 1,
      id: 'record:1',
      kind: 'record-detail',
      page: '/gov-job/notes',
      snapshot: { recordId: 'r1', title: '一条记录' },
      title: '一条记录',
    };

    assert.deepEqual(labelsOf(entry), ['公考']);
  });
});
