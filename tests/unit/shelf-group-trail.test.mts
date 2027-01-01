import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ShelfEntry } from '../../src/shelf/types.ts';
import { shelfGroupTrail } from '../../src/pages/Shelf/utils.ts';

/** 段名序列：断言只看「这一段叫什么」，键与落点另外单点验 */
const labelsOf = (entry: ShelfEntry): string[] =>
  shelfGroupTrail(entry).map(({ label }) => label);

/** 文件页收进来的图片：快照里只有绝对路径 */
const imageEntry = (activeId: string, storageScope = 'files'): ShelfEntry => ({
  createdAt: 1,
  id: `image:${activeId}`,
  kind: 'image-preview',
  page: '/files',
  snapshot: { activeId, items: [{ id: activeId }], storageScope },
  title: 'a.png',
});

describe('置物架页的分组路径', () => {
  it('文件页的图片按所在目录分段，主目录那一段省掉', () => {
    const trail = shelfGroupTrail(imageEntry('/Users/lqd/Downloads/Images/a.png'));

    assert.deepEqual(
      trail.map(({ label }) => label),
      ['文件', 'Downloads', 'Images'],
    );
  });

  it('文件页文件夹段的落点是目录参数：点它进文件页那一层', () => {
    const trail = shelfGroupTrail(imageEntry('/Users/lqd/Downloads/Images/a.png'));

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
    const entry: ShelfEntry = {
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
    const entry: ShelfEntry = {
      createdAt: 1,
      id: 'record:1',
      kind: 'record-detail',
      page: '/gov-job/notes',
      snapshot: { recordId: 'r1', title: '一条记录' },
      title: '一条记录',
    };

    assert.deepEqual(labelsOf(entry), ['公考']);
  });

  it('没记过键链的旧条目按页面口径推出落点：点「句子成分」进那一层', () => {
    const entry: ShelfEntry = {
      createdAt: 1,
      id: 'note:2',
      kind: 'markdown-preview',
      page: '/english/grammar',
      snapshot: {
        relativePath: 'grammar/句子基础/句子成分/找出主语和谓语.md',
        storageScope: 'grammar',
        title: '找出主语和谓语',
      },
      title: '找出主语和谓语',
    };

    const trail = shelfGroupTrail(entry);

    assert.deepEqual(
      trail.map(({ label }) => label),
      ['英语', '语法', '句子基础', '句子成分'],
    );
    assert.equal(trail[2]?.to, '/english/grammar?path=category:句子基础');
    assert.equal(
      trail[3]?.to,
      '/english/grammar?path=category:句子基础%2Ccategory:句子基础/句子成分',
    );
  });

  it('推不出键链的页面只展示文件夹段：宁可点不动，也不跳错地方', () => {
    const entry: ShelfEntry = {
      createdAt: 1,
      id: 'note:3',
      kind: 'markdown-preview',
      page: '/gov-job/notes',
      snapshot: {
        relativePath: 'gov-job/言语理解/片段阅读/主旨题.md',
        storageScope: 'gov-job',
        title: '主旨题',
      },
      title: '主旨题',
    };

    const trail = shelfGroupTrail(entry);

    assert.deepEqual(trail.map(({ label }) => label), [
      '公考',
      '言语理解',
      '片段阅读',
    ]);
    assert.equal(trail[1]?.to, undefined);
    assert.equal(trail[2]?.to, undefined);
  });

  it('收架时记过键链就照它来：父组那几层按尾部对齐', () => {
    const entry: ShelfEntry = {
      createdAt: 1,
      id: 'note:4',
      kind: 'markdown-preview',
      page: '/tech/solutions',
      snapshot: {
        relativePath: 'solutions/react/并发与调度.md',
        storageScope: 'tech-solutions',
        title: '并发与调度',
        trailKeys: ['group:interview', 'category:react'],
      },
      title: '并发与调度',
    };

    const trail = shelfGroupTrail(entry);

    assert.deepEqual(labelsOf(entry), ['技术', '解决方案', 'react']);
    assert.equal(
      trail[2]?.to,
      '/tech/solutions?path=group:interview%2Ccategory:react',
    );
  });
});
