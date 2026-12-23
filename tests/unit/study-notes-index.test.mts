import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import {
  buildStudyIndex,
  isStudyPath,
} from '../../server/tech-notes/study-notes-index.ts';

/** 造一个假记录仓库：`study/` 下按领域铺几篇，含配图目录与隐藏目录 */
const makeRepo = async (): Promise<string> => {
  const root = await mkdtemp(path.join(tmpdir(), 'study-index-'));

  await mkdir(path.join(root, 'solutions'));
  await writeFile(
    path.join(root, 'solutions', 'categories.json'),
    JSON.stringify({
      categories: [
        { key: 'backend', name: '服务端' },
        { key: 'database', name: '数据库' },
        { key: 'typescript', name: 'TypeScript' },
      ],
    }),
  );
  await mkdir(path.join(root, 'study', 'database', 'storage'), {
    recursive: true,
  });
  await mkdir(path.join(root, 'study', 'backend'), { recursive: true });
  await mkdir(path.join(root, 'study', 'assets', 'table'), { recursive: true });
  await mkdir(path.join(root, 'study', '.cache'), { recursive: true });

  await writeFile(
    path.join(root, 'study', 'database', '表.md'),
    '# 表 学习笔记\n\n正文\n',
    'utf-8',
  );
  await writeFile(
    path.join(root, 'study', 'database', 'storage', 'wal.md'),
    '# WAL\n\n正文\n',
    'utf-8',
  );
  await writeFile(
    path.join(root, 'study', 'database', 'no-title.md'),
    '没有一级标题\n',
    'utf-8',
  );
  await writeFile(
    path.join(root, 'study', 'assets', 'table', 'shot.md'),
    '# 配图说明\n',
    'utf-8',
  );
  await writeFile(
    path.join(root, 'study', '.cache', 'tmp.md'),
    '# 缓存\n',
    'utf-8',
  );

  return root;
};

describe('学习笔记索引', () => {
  let repo = '';

  before(async () => {
    repo = await makeRepo();
  });

  after(async () => {
    await rm(repo, { force: true, recursive: true });
  });

  it('分类取一级目录：空领域也在清单里，配图与隐藏目录不算', async () => {
    const index = await buildStudyIndex(repo);

    assert.deepEqual(
      index.categories.map((category) => [category.key, category.count]),
      [
        ['backend', 0],
        ['database', 3],
      ],
    );
  });

  it('标题取第一个 H1 并去掉「学习笔记」后缀，没有 H1 退成文件名', async () => {
    const index = await buildStudyIndex(repo);
    const titles = Object.fromEntries(
      index.records.map((record) => [record.path, record.title]),
    );

    assert.equal(titles['study/database/表.md'], '表');
    assert.equal(titles['study/database/storage/wal.md'], 'WAL');
    assert.equal(titles['study/database/no-title.md'], 'no-title');
  });

  it('更深一层的子目录仍归一级目录，路径是相对仓库根的正斜杠形式', async () => {
    const index = await buildStudyIndex(repo);
    const nested = index.records.find(
      (record) => record.path === 'study/database/storage/wal.md',
    );

    assert.equal(nested?.category, 'database');
    assert.equal(nested?.categoryLabel, '数据库');
  });

  it('记录按更新时间倒序，最近的在前', async () => {
    const index = await buildStudyIndex(repo);
    const times = index.records.map((record) => record.updatedAt);

    assert.deepEqual(times.toSorted().reverse(), times);
  });

  it('还没有 study/ 目录时是空库，不报错', async () => {
    const empty = await mkdtemp(path.join(tmpdir(), 'study-empty-'));
    const index = await buildStudyIndex(empty);

    assert.equal(index.count, 0);
    assert.deepEqual(index.categories, []);

    await rm(empty, { force: true, recursive: true });
  });

  it('从共享领域清单读取展示名，未建学习目录的领域不会出现在列表', async () => {
    const index = await buildStudyIndex(repo);

    assert.deepEqual(
      index.categories.map((item) => item.label),
      ['服务端', '数据库'],
    );
  });

  it('未登记的学习目录保留原名', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'study-domain-'));

    try {
      await mkdir(path.join(root, 'study', 'my-own'), { recursive: true });
      const index = await buildStudyIndex(root);

      assert.equal(index.categories[0]?.label, 'my-own');
    } finally {
      await rm(root, { force: true, recursive: true });
    }
  });
});

describe('学习笔记路径放行', () => {
  it('只认 study/ 下的 .md', () => {
    assert.equal(isStudyPath('study/database/表.md'), true);
    assert.equal(isStudyPath('study/database/表.txt'), false);
    assert.equal(isStudyPath('notes/database/表.md'), false);
    assert.equal(isStudyPath('study/../package.json'), false);
  });
});
