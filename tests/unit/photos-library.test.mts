import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { PhotosLibraryDeniedError } from '../../scripts/vite/photos-library-files.ts';
import { scanPhotosLibrary } from '../../scripts/vite/photos-library.ts';

/** 两个资产 UUID：一个已下载原片，一个只在 iCloud（只有派生图） */
const LOCAL_ID = '8B127C08-2D50-4C0B-A4E3-480F31C1354C';
const CLOUD_ID = 'D4CBA59D-0265-4B65-B0DC-59911AC5FDAD';

describe('photos-library', () => {
  let root = '';
  let library = '';

  before(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'photos-library-'));
    library = path.join(root, 'Photos Library.photoslibrary');

    await mkdir(path.join(library, 'originals', '8'), { recursive: true });
    await mkdir(path.join(library, 'resources', 'derivatives', '8'), {
      recursive: true,
    });

    /** 本机已下载的原片 */
    await writeFile(path.join(library, 'originals', '8', `${LOCAL_ID}.heic`), 'a');
    /** 同一资产的低清与较大预览：应优先较大的 `_102_o` */
    await writeFile(
      path.join(library, 'resources', 'derivatives', '8', `${LOCAL_ID}_1_105_c.jpeg`),
      'b',
    );
    await writeFile(
      path.join(library, 'resources', 'derivatives', '8', `${LOCAL_ID}_1_102_o.jpeg`),
      'c',
    );
    /** 云端资产的预览与视频封面 */
    await writeFile(
      path.join(library, 'resources', 'derivatives', '8', `${CLOUD_ID}_4_5005_c.jpeg`),
      'd',
    );
    await writeFile(
      path.join(library, 'resources', 'derivatives', '8', `${CLOUD_ID}.THM`),
      'e',
    );
    /** 谁都不认识的杂项与隐藏项 */
    await writeFile(path.join(library, 'originals', '8', 'notes.txt'), 'f');
    await writeFile(path.join(library, 'originals', '8', '.hidden.png'), 'g');
  });

  after(async () => {
    await chmod(path.join(library, 'originals'), 0o755);
    await rm(root, { force: true, recursive: true });
  });

  it('按 App 元数据出全库清单：原片优先，云端用派生图', async () => {
    const listing = await scanPhotosLibrary(library, [
      {
        id: `${LOCAL_ID}/L0/001`,
        name: 'IMG_9167.HEIC',
        size: 2_100_000,
        takenMs: 1_790_000_000_000,
        uuid: LOCAL_ID,
      },
      {
        id: `${CLOUD_ID}/L0/001`,
        name: 'IMG_0092.MOV',
        size: 53_000_000,
        takenMs: 1_650_000_000_000,
        uuid: CLOUD_ID,
      },
    ]);

    assert.equal(listing.truncated, false);
    assert.equal(listing.library, library);
    /** 拍摄时间新的在前 */
    assert.deepEqual(
      listing.items.map((item) => `${item.name}:${item.kind}:${item.local}`),
      ['IMG_9167.HEIC:image:true', 'IMG_0092.MOV:video:false'],
    );
    assert.equal(
      listing.items[0]?.path,
      path.join(library, 'originals', '8', `${LOCAL_ID}.heic`),
    );
    assert.equal(
      listing.items[1]?.path,
      path.join(library, 'resources', 'derivatives', '8', `${CLOUD_ID}.THM`),
    );
    assert.ok(listing.items.every((item) => item.takenAt.includes('T')));
    /** 资产全 id 原样带到条目上，页面下载云端原片时按它定位 */
    assert.equal(listing.items[0]?.id, `${LOCAL_ID}/L0/001`);
  });

  it('同一 UUID 有多份派生图时优先较大的预览', async () => {
    const onlyDerivatives = path.join(root, 'Cloud.photoslibrary');
    const shard = path.join(onlyDerivatives, 'resources', 'derivatives', '8');

    await mkdir(path.join(onlyDerivatives, 'originals'), { recursive: true });
    await mkdir(shard, { recursive: true });
    await writeFile(path.join(shard, `${CLOUD_ID}_1_105_c.jpeg`), 'small');
    await writeFile(path.join(shard, `${CLOUD_ID}_1_102_o.jpeg`), 'bigger');

    const listing = await scanPhotosLibrary(onlyDerivatives, [
      { id: `${CLOUD_ID}/L0/001`, name: 'IMG_0001.HEIC', size: 1, takenMs: 1, uuid: CLOUD_ID },
    ]);

    assert.equal(
      listing.items[0]?.path,
      path.join(shard, `${CLOUD_ID}_1_102_o.jpeg`),
    );
  });

  it('拿不到「照片」App 元数据时回落盘上文件，名字取文件名', async () => {
    const listing = await scanPhotosLibrary(library, null);

    assert.deepEqual(
      listing.items.map((item) => item.name).toSorted(),
      [`${LOCAL_ID}.heic`, `${CLOUD_ID}.THM`],
    );

    const local = listing.items.find((item) => item.name === `${LOCAL_ID}.heic`);
    const cloud = listing.items.find((item) => item.name === `${CLOUD_ID}.THM`);

    assert.equal(local?.local, true);
    assert.equal(cloud?.local, false);
  });

  it('原片目录读不到时抛权限错误，而不是当成空图库', async () => {
    await chmod(path.join(library, 'originals'), 0o000);

    await assert.rejects(
      scanPhotosLibrary(library, null),
      (error: unknown) => error instanceof PhotosLibraryDeniedError,
    );

    await chmod(path.join(library, 'originals'), 0o755);
  });
});
