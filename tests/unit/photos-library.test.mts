import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import {
  PhotosLibraryDeniedError,
  scanPhotosLibrary,
} from '../../scripts/vite/photos-library.ts';

describe('photos-library', () => {
  let root = '';
  let library = '';

  before(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'photos-library-'));
    library = path.join(root, 'Photos Library.photoslibrary');

    await mkdir(path.join(library, 'originals', '0'), { recursive: true });
    await mkdir(path.join(library, 'resources', 'derivatives'), { recursive: true });
    await mkdir(path.join(library, 'database'), { recursive: true });

    await writeFile(path.join(library, 'originals', 'IMG_0001.JPG'), 'a');
    await writeFile(path.join(library, 'originals', '0', 'IMG_0002.HEIC'), 'b');
    await writeFile(path.join(library, 'originals', 'IMG_0003.MOV'), 'c');
    await writeFile(path.join(library, 'originals', 'notes.txt'), 'd');
    await writeFile(path.join(library, '.hidden.png'), 'e');
    await writeFile(
      path.join(library, 'resources', 'derivatives', 'thumb.JPG'),
      'f',
    );
    await writeFile(path.join(library, 'database', 'Photos.sqlite'), 'g');
  });

  after(async () => {
    await chmod(library, 0o755);
    await rm(root, { force: true, recursive: true });
  });

  it('只扫 originals 里的图片与视频，跳过派生图、数据库与隐藏项', async () => {
    const listing = await scanPhotosLibrary(library);
    const names = listing.items.map((item) => item.name).toSorted();

    assert.deepEqual(names, ['IMG_0001.JPG', 'IMG_0002.HEIC', 'IMG_0003.MOV']);
    assert.equal(listing.truncated, false);
    assert.equal(listing.library, library);

    const kinds = listing.items
      .map((item) => `${item.name}:${item.kind}`)
      .toSorted();

    assert.deepEqual(kinds, [
      'IMG_0001.JPG:image',
      'IMG_0002.HEIC:image',
      'IMG_0003.MOV:video',
    ]);
  });

  it('按拍摄 / 导入时间新的在前，并给出 ISO 文本', async () => {
    const listing = await scanPhotosLibrary(library);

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

  it('没有 originals 的老图库退回整包扫描，仍跳过数据库', async () => {
    const legacy = path.join(root, 'Legacy.photoslibrary');

    await mkdir(path.join(legacy, 'Masters'), { recursive: true });
    await mkdir(path.join(legacy, 'database'), { recursive: true });
    await writeFile(path.join(legacy, 'Masters', 'IMG_0004.JPG'), 'h');
    await writeFile(path.join(legacy, 'database', 'Library.apdb'), 'i');

    const listing = await scanPhotosLibrary(legacy);

    assert.deepEqual(
      listing.items.map((item) => item.name),
      ['IMG_0004.JPG'],
    );
  });

  it('读不到时抛权限错误，而不是当成空图库', async () => {
    const locked = path.join(root, 'Locked.photoslibrary');

    await mkdir(path.join(locked, 'originals'), { recursive: true });
    await writeFile(path.join(locked, 'originals', 'IMG_0005.JPG'), 'j');
    await chmod(path.join(locked, 'originals'), 0o000);

    await assert.rejects(
      scanPhotosLibrary(locked),
      (error: unknown) => error instanceof PhotosLibraryDeniedError,
    );

    await chmod(path.join(locked, 'originals'), 0o755);
  });
});
