import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { moveAcrossDevices } from '../../server/files/files-move.ts';

test('跨盘复制完成并发布后才删除源目录，保留软链', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'dashboard-move-test-'));
  try {
    const source = path.join(root, 'source');
    const target = path.join(root, 'destination', 'entry');
    await mkdir(source);
    await mkdir(path.dirname(target));
    await writeFile(path.join(source, 'file'), 'hello');
    await symlink('file', path.join(source, 'link'));
    await moveAcrossDevices(source, target, async (copy, destination) => {
      assert.equal(await readFile(path.join(source, 'file'), 'utf8'), 'hello');
      await rename(copy, destination);
    });
    assert.equal(await readFile(path.join(target, 'link'), 'utf8'), 'hello');
    assert.deepEqual(await readdir(root), ['destination']);
    assert.deepEqual(await readdir(path.dirname(target)), ['entry']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('发布冲突时保留源和目标并清理临时副本', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'dashboard-move-test-'));
  try {
    const source = path.join(root, 'source');
    const target = path.join(root, 'target');
    await writeFile(source, 'source');
    await writeFile(target, 'target');
    await assert.rejects(moveAcrossDevices(source, target, async () => {
      throw new Error('conflict');
    }), /conflict/);
    assert.equal(await readFile(source, 'utf8'), 'source');
    assert.equal(await readFile(target, 'utf8'), 'target');
    assert.deepEqual((await readdir(root)).sort(), ['source', 'target']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
