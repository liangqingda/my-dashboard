import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import {
  buildStudyIndex,
  isStudyPath,
  readStudyNote,
} from '../../server/study/study-notes-index.ts';

/** 造一个假记录仓库：`study/` 下按领域铺几篇，含根目录、配图目录与隐藏目录 */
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
    path.join(root, 'study', '目录.md'),
    '# study · 目录\n',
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

  it('语法讲解保留根目录与中文子目录，仍不读取软链', async () => {
    const name = 'grammar/时态与体/过去时/一般过去时.md';
    const body = '# 一般过去时\n\n例句';
    const link = 'grammar/时态与体/外部.md';

    await mkdir(path.dirname(path.join(repo, name)), { recursive: true });
    await writeFile(path.join(repo, 'grammar', '目录.md'), '# grammar · 目录\n');
    await writeFile(path.join(repo, name), body);
    await symlink(path.join(repo, 'study/database/表.md'), path.join(repo, link));

    const index = await buildStudyIndex(repo, 'grammar');

    assert.deepEqual(
      index.records.map((record) => [record.path, record.category]),
      [
        ['grammar/时态与体/过去时/一般过去时.md', '时态与体'],
        ['grammar/目录.md', ''],
      ],
    );
    assert.deepEqual(
      index.categories.map((category) => [category.key, category.label, category.count]),
      [
        ['', '根目录', 1],
        ['时态与体', '时态与体', 1],
      ],
    );
    assert.equal(index.records[0].path, name);
    assert.equal(index.records[0].title, '一般过去时');
    assert.equal(await readStudyNote(repo, 'grammar', name), body);
    assert.equal(await readStudyNote(repo, 'grammar', link), null);
    assert.equal(isStudyPath(name, 'study'), false);

    for (const other of ['study/database/表.md', 'notes/grammar/grammar-x.md',
      'grammar/../notes/grammar/x.md']) {
      assert.equal(isStudyPath(other, 'grammar'), false);
    }

    for (const other of ['grammar/assets/x.md', 'grammar/.draft/x.md', 'grammar/README.md']) {
      assert.equal(isStudyPath(other, 'grammar'), true);
    }
  });

  it('分类取一级目录：根目录、配图与隐藏目录里的 Markdown 都在清单里', async () => {
    const index = await buildStudyIndex(repo);

    assert.deepEqual(
      index.categories.map((category) => [category.key, category.count]),
      [
        ['backend', 0],
        ['database', 3],
        ['.cache', 1],
        ['', 1],
        ['assets', 1],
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
    assert.equal(titles['study/目录.md'], 'study · 目录');

    const rootRecord = index.records.find(
      (record) => record.path === 'study/目录.md',
    );

    assert.equal(rootRecord?.category, '');
    assert.equal(rootRecord?.categoryLabel, '根目录');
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
      ['服务端', '数据库', '.cache', '根目录', 'assets'],
    );
  });

  it('目录篇的链接顺序进索引：层路径 → 子项名，重复与外链不算', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'study-order-'));

    try {
      await mkdir(path.join(root, 'study', 'database', 'SQL语法'), {
        recursive: true,
      });
      await mkdir(path.join(root, 'study', 'database', '表'), { recursive: true });
      await writeFile(
        path.join(root, 'study', '目录.md'),
        [
          '# study · 目录',
          '',
          '- [database](study/database/目录.md) — 数据库',
          '',
        ].join('\n'),
        'utf-8',
      );
      await writeFile(
        path.join(root, 'study', 'database', '目录.md'),
        [
          '# database · 目录',
          '',
          '| 主题 | 落点 |',
          '| --- | --- |',
          '| SQL语法 | [SQL语法](study/database/SQL语法/目录.md) |',
          '| 表 | [表](表/目录.md) |',
          '| SQL语法 | [再列一次](study/database/SQL语法/目录.md) |',
          '| 外链 | [官网](https://example.com/db) |',
          '',
        ].join('\n'),
        'utf-8',
      );

      const index = await buildStudyIndex(root);

      assert.deepEqual(index.orders, {
        study: ['database'],
        'study/database': ['SQL语法', '表'],
      });
    } finally {
      await rm(root, { force: true, recursive: true });
    }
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
