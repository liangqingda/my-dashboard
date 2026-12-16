/**
 * 内置 Markdown 预览的读侧：只收绝对路径的 `.md` / `.markdown` 常规文件。
 * 不测 iCloud 占位下载——那要真实 iCloud 目录与网络，留给人手验证。
 */

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

import { readMarkdownFile } from '../../scripts/server/files/files-markdown.ts';

let root = '';

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'files-markdown-'));
  await writeFile(path.join(root, 'note.md'), '# 标题\n\n正文\n');
  await writeFile(path.join(root, 'plain.txt'), '不是 Markdown');
  await mkdir(path.join(root, 'folder.md'));
});

after(async () => {
  await rm(root, { force: true, recursive: true });
});

test('Markdown 正文：绝对路径的 .md 通过，大小写也认', async () => {
  assert.equal(
    await readMarkdownFile(path.join(root, 'note.md')),
    '# 标题\n\n正文\n',
  );

  await writeFile(path.join(root, 'UPPER.MARKDOWN'), '# upper');
  assert.equal(
    await readMarkdownFile(` ${path.join(root, 'UPPER.MARKDOWN')} `),
    '# upper',
  );
});

test('Markdown 正文：相对路径 / 非 Markdown / 目录 / 缺失都拒收', async () => {
  await assert.rejects(readMarkdownFile('note.md'), /绝对路径/);
  await assert.rejects(readMarkdownFile('   '), /缺少文件路径/);
  await assert.rejects(
    readMarkdownFile(path.join(root, 'plain.txt')),
    /只支持 Markdown/,
  );
  await assert.rejects(
    readMarkdownFile(path.join(root, 'folder.md')),
    /不是常规文件/,
  );
  await assert.rejects(
    readMarkdownFile(path.join(root, 'missing.md')),
    /不存在/,
  );
});
