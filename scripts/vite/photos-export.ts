/**
 * 把「照片」图库里的一条云端资产拉到本机：给云端的视频「下载完再播放」用。
 *
 * 为什么只能借「照片」App：iCloud 原片的下落归它管，盘上只有一个 TCC 保护的图库包，
 * 自己解 iCloud 不现实。`export` 这一条会先把原片拉回本机再写出一个副本，
 * 实测 425 KB 的视频约 2 秒；体积大的视频耗时跟着下载走，所以调用方要给 loading。
 *
 * 落地在 `node_modules/.cache`，按资产 id 分目录：同一资产下载过一次就复用，
 * 超过 TTL 的目录在下次请求时清掉，不让缓存无限长。
 *
 * 同一资产并发请求走单飞（同一个 Promise），避免连点触发多次导出。
 */

import { execFile } from 'node:child_process';
import type { Dirent } from 'node:fs';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 导出缓存根：与其它本机缓存同一处，不进版本库 */
const EXPORT_ROOT = path.join(
  process.cwd(),
  'node_modules',
  '.cache',
  'my-dashboard-photos',
);

/** 资产全 id：`UUID/L0/001`，图库自己认的定位方式 */
const ASSET_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/L0\/\d{3}$/i;

/** 导出超时：大视频要从 iCloud 拉，给足 3 分钟 */
const EXPORT_TIMEOUT_MS = 180_000;

/** 缓存有效期：过了就清，磁盘不让它无限涨 */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** 导出失败：调用方按文案提示，不当成 500 */
export class PhotosExportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotosExportError';
  }
}

/**
 * JXA：按全 id 找到资产后 `export` 到指定目录。
 * `usingOriginals` 取原片本身（不是转码后的版本），视频码率与体积保持不变。
 */
const exportScript = (assetId: string, folder: string): string => `
function run() {
  const app = Application('Photos');
  const items = app.mediaItems;
  const ids = items.id();
  const wanted = ${JSON.stringify(assetId)};

  for (let index = 0; index < ids.length; index += 1) {
    if (String(ids[index]) === wanted) {
      app.export([items[index]], { to: Path(${JSON.stringify(folder)}), usingOriginals: true });

      return 'ok';
    }
  }

  return 'missing';
}
`;

/** 资产 id → 缓存目录：斜杠换成短横，一个资产一个目录 */
const folderFor = (assetId: string): string =>
  path.join(EXPORT_ROOT, assetId.toUpperCase().replace(/\//g, '-'));

/** 目录里已经导出的文件（非空的那一个）；没有返回 null */
const exportedFile = async (folder: string): Promise<string | null> => {
  let entries: Dirent[];

  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    if (entry.isFile() && !entry.name.startsWith('.')) {
      return path.join(folder, entry.name);
    }
  }

  return null;
};

/** 清掉超过 TTL 的导出目录：失败不影响本次请求 */
const pruneExports = async (): Promise<void> => {
  let entries: Dirent[];

  try {
    entries = await readdir(EXPORT_ROOT, { withFileTypes: true });
  } catch {
    return;
  }

  const now = Date.now();

  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const target = path.join(EXPORT_ROOT, entry.name);

        try {
          const info = await stat(target);

          if (now - info.mtimeMs > CACHE_TTL_MS) {
            await rm(target, { force: true, recursive: true });
          }
        } catch {
          // 单个目录清不掉就算了，不拖垮本次导出
        }
      }),
  );
};

/** 真正跑一次导出：已经有文件就直接复用，否则让「照片」App 写出来 */
const runExport = async (assetId: string): Promise<string> => {
  const folder = folderFor(assetId);
  const cached = await exportedFile(folder);

  if (cached !== null) {
    return cached;
  }

  await mkdir(folder, { recursive: true });

  let stdout = '';

  try {
    ({ stdout } = await execFileAsync(
      'osascript',
      ['-l', 'JavaScript', '-e', exportScript(assetId, folder)],
      { timeout: EXPORT_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024 },
    ));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    throw new PhotosExportError(`从 iCloud 拉取原片失败：${reason}`);
  }

  if (stdout.trim() !== 'ok') {
    throw new PhotosExportError('「照片」里已经没有这条资产了，刷新相册再看看');
  }

  const written = await exportedFile(folder);

  if (written === null) {
    throw new PhotosExportError('「照片」没有导出任何文件，请先在「照片」里打开这条再试');
  }

  await pruneExports();

  return written;
};

/** 正在导出的资产：同一 id 的并发请求共用一次导出 */
const inflight = new Map<string, Promise<string>>();

/**
 * 把一条云端资产拉到本机，返回可播放 / 可预览的绝对路径。
 *
 * @param assetId 「照片」App 的资产全 id（`UUID/L0/001`）
 * @throws `PhotosExportError` id 不合法、资产已不存在或导出失败时
 */
export const fetchPhotoAsset = async (assetId: string): Promise<string> => {
  const trimmed = assetId.trim();

  if (!ASSET_ID_PATTERN.test(trimmed)) {
    throw new PhotosExportError('资产 id 格式不对，没法定位「照片」里的这一条');
  }

  const key = trimmed.toUpperCase();
  const running = inflight.get(key);

  if (running !== undefined) {
    return running;
  }

  const task = runExport(trimmed).finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, task);

  return task;
};
