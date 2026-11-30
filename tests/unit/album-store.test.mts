import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import {
  defaultAlbumDir,
  listAlbum,
} from '../../scripts/vite/album-store.ts';

describe('album-store', () => {
  let root = '';

  before(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'album-store-'));

    await mkdir(path.join(root, 'trip', '2026'), { recursive: true });
    await mkdir(path.join(root, 'Photos Library.photoslibrary'), { recursive: true });

    await writeFile(path.join(root, 'cover.jpg'), 'a');
    await writeFile(path.join(root, 'trip', 'clip.mp4'), 'b');
    await writeFile(path.join(root, 'trip', '2026', 'raw.HEIC'), 'c');
    await writeFile(path.join(root, 'trip', 'notes.txt'), 'd');
    await writeFile(path.join(root, '.hidden.png'), 'e');
    await writeFile(path.join(root, 'Photos Library.photoslibrary', 'originals.jpg'), 'f');
  });

  after(async () => {
    await rm(root, { force: true, recursive: true });
  });

  it('只收图片与视频，递归子目录，跳过隐藏项与图库包', async () => {
    const listing = await listAlbum(root);
    const names = listing.items.map((item) => item.name).toSorted();

    assert.deepEqual(names, ['clip.mp4', 'cover.jpg', 'raw.HEIC']);
    assert.equal(listing.truncated, false);
    assert.equal(listing.dir, root);

    const kinds = listing.items.map((item) => `${item.name}:${item.kind}`).toSorted();

    assert.deepEqual(kinds, ['clip.mp4:video', 'cover.jpg:image', 'raw.HEIC:image']);
  });

  it('按拍摄 / 落盘时间新的在前，并给出 ISO 文本', async () => {
    const listing = await listAlbum(root);

    for (let index = 1; index < listing.items.length; index += 1) {
      const previous = listing.items[index - 1];
      const current = listing.items[index];

      assert.ok(previous !== undefined && current !== undefined);

      if (previous.takenMs === current.takenMs) {
        continue;
      }

      assert.ok(previous.takenMs > current.takenMs);
    }

    assert.ok(listing.items.every((item) => item.takenAt.includes('T')));
  });

  it('空参数回落默认相册目录', () => {
    assert.match(defaultAlbumDir(), /Pictures$/);
    assert.ok(path.isAbsolute(defaultAlbumDir()));
  });

  it('目录不存在时抛可读的错误', async () => {
    await assert.rejects(
      listAlbum(path.join(root, 'missing')),
      /目录不存在/,
    );
  });

  it('相对路径直接拒绝', async () => {
    await assert.rejects(listAlbum('relative-dir'), /绝对路径/);
  });
});
