/**
 * 照片图库：读「照片」App 图库里原片的清单，只给摘要，不读文件内容。
 *
 * 图库包（`~/Pictures/*.photoslibrary`）受系统隐私保护（TCC）保护，只有「照片」App 自己、
 * 以及拿到「完全磁盘访问权限」的进程能读；读不到时抛 `PhotosLibraryDeniedError`，
 * 让页面直接给授权指引，而不是显示成空相册。
 *
 * 扫描口径：
 * - 只扫包里的 `originals`（老版本没有这个目录就整包扫），跳过数据库、派生图、撤销记录；
 * - 只看扩展名归类（与文件页同一份 `isImageFileName` / `isVideoFileName`），符号链接与隐藏项跳过；
 * - 条目数或递归深度封顶，撞到就标记 `truncated`，不让进页面时扫整份图库。
 *
 * 时间口径：取文件的创建时间（`birthtimeMs`），读不到才回落修改时间；图库里原片文件的
 * 创建时间就是导入时保留下来的资产时间，按月按年分组够用，不解析 EXIF。
 *
 * 媒体字节不在这里出：缩略图 / 整图 / 视频仍走文件页已有的
 * `/api/files/thumb`、`/api/files/image`、`/api/files/content`，那三个接口只认绝对路径，
 * 拿到权限后能直接读图库里的文件。
 */

import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import { isImageFileName, isVideoFileName } from './files-store.ts';

/** 一条图库媒体：图片或视频 */
export type PhotosLibraryKind = 'image' | 'video';

/** 图库里的一条媒体摘要 */
export type PhotosLibraryItem = {
  /** 原片文件名（含扩展名；图库里多为导入时的名字，部分是 UUID） */
  name: string;
  /** 原片绝对路径 */
  path: string;
  /** 媒体类型：图片 / 视频 */
  kind: PhotosLibraryKind;
  /** 文件体积（字节） */
  size: number;
  /** 拍摄 / 导入时间（毫秒时间戳）：创建时间优先，读不到回落修改时间 */
  takenMs: number;
  /** 同一份时间的 ISO 文本 */
  takenAt: string;
  /** 最后修改时间（毫秒时间戳），按时间排序的兜底 */
  updatedMs: number;
};

/** 一次图库扫描的结果 */
export type PhotosLibraryListing = {
  /** 图库包绝对路径 */
  library: string;
  /** 图片与视频，按 `takenMs` 新的在前 */
  items: PhotosLibraryItem[];
  /** 条目数或递归深度撞到预算上限：列表不是整份图库 */
  truncated: boolean;
};

/** 图库包读不到：没拿到完全磁盘访问权限 */
export class PhotosLibraryDeniedError extends Error {
  constructor(target: string) {
    super(
      `「照片」图库受系统隐私保护，当前进程读不到 ${target}；` +
        '需要在「系统设置 → 隐私与安全性 → 完全磁盘访问权限」里授权运行开发服务器的应用，' +
        '完全退出并重开它之后再刷新。',
    );
    this.name = 'PhotosLibraryDeniedError';
  }
}

/** 没找到图库包：这台机器没有「照片」图库 */
export class PhotosLibraryMissingError extends Error {
  constructor(pictures: string) {
    super(`在 ${pictures} 下没有找到 .photoslibrary 图库包`);
    this.name = 'PhotosLibraryMissingError';
  }
}

/** 只认这一种包名后缀 */
const LIBRARY_SUFFIX = '.photoslibrary';

/** 一次最多收多少条：再多也不适合整份渲染 */
const MAX_ITEMS = 4000;

/** 递归深度上限（扫描根算 0 层） */
const MAX_DEPTH = 8;

/** 图库包里不扫的目录：数据库、派生图、缩略图、撤销记录都不是原片 */
const SKIPPED_DIR_NAMES: readonly string[] = [
  'database',
  'resources',
  'scopes',
  'private',
  'mutations',
  'previews',
];

/** 系统隐私保护拦下的读盘错误 */
const isPermissionDenied = (error: unknown): boolean => {
  const code = (error as NodeJS.ErrnoException).code;

  return code === 'EACCES' || code === 'EPERM';
};

/** 隐藏项（点开头）不参与扫描 */
const isHiddenName = (name: string): boolean => name.startsWith('.');

/** 包内不进入的目录按名字整段跳过 */
const isSkippedDir = (name: string): boolean =>
  SKIPPED_DIR_NAMES.includes(name.toLowerCase());

/** 按扩展名给出媒体类型；不是图片 / 视频返回 null */
const kindOf = (name: string): PhotosLibraryKind | null => {
  if (isImageFileName(name)) {
    return 'image';
  }

  if (isVideoFileName(name)) {
    return 'video';
  }

  return null;
};

/** 取「拍摄 / 导入时间」：创建时间读得到就用它，读不到回落修改时间 */
const takenTimeOf = (info: {
  birthtimeMs: number;
  mtimeMs: number;
}): number =>
  Number.isFinite(info.birthtimeMs) && info.birthtimeMs > 0
    ? info.birthtimeMs
    : info.mtimeMs;

/** 排序：时间新的在前，同一时刻按文件名稳定兜底 */
const compareItems = (a: PhotosLibraryItem, b: PhotosLibraryItem): number =>
  b.takenMs - a.takenMs || a.name.localeCompare(b.name, 'zh-Hans-CN');

/** 读一层目录；子目录读不到按空目录处理，不拖垮同级其它目录 */
const readEntries = async (dir: string): Promise<Dirent[]> => {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

/**
 * 找到本机的图库包：`~/Pictures` 下第一个 `.photoslibrary`。
 *
 * @throws `PhotosLibraryDeniedError` 连「图片」目录都读不到时
 * @throws `PhotosLibraryMissingError` 没有图库包时
 */
export const photosLibraryRoot = async (): Promise<string> => {
  const pictures = path.join(homedir(), 'Pictures');
  let entries: Dirent[];

  try {
    entries = await readdir(pictures, { withFileTypes: true });
  } catch (error) {
    if (isPermissionDenied(error)) {
      throw new PhotosLibraryDeniedError(pictures);
    }

    throw error;
  }

  const libraries = entries
    .filter(
      (entry) =>
        entry.isDirectory() && entry.name.toLowerCase().endsWith(LIBRARY_SUFFIX),
    )
    .map((entry) => entry.name)
    .sort();
  const first = libraries[0];

  if (first === undefined) {
    throw new PhotosLibraryMissingError(pictures);
  }

  return path.join(pictures, first);
};

/** 扫描根：优先 `originals`，老布局没有这个目录时退到整包（靠跳过名单避让数据库） */
const scanRootOf = async (library: string): Promise<string> => {
  const originals = path.join(library, 'originals');

  try {
    await readdir(originals, { withFileTypes: true });

    return originals;
  } catch (error) {
    if (isPermissionDenied(error)) {
      throw new PhotosLibraryDeniedError(originals);
    }
  }

  return library;
};

/**
 * 扫一个图库包里的全部图片与视频。
 *
 * @param library 图库包绝对路径
 * @throws `PhotosLibraryDeniedError` 没拿到完全磁盘访问权限时
 */
export const scanPhotosLibrary = async (
  library: string,
): Promise<PhotosLibraryListing> => {
  const root = await scanRootOf(library);

  const items: PhotosLibraryItem[] = [];
  let truncated = false;
  /** 待扫目录：先扫浅层，撞预算时留下的空档最少 */
  const pending: { dir: string; depth: number }[] = [{ dir: root, depth: 0 }];

  while (pending.length > 0) {
    const current = pending.shift();

    if (current === undefined) {
      break;
    }

    const entries = await readEntries(current.dir);

    for (const entry of entries) {
      if (items.length >= MAX_ITEMS) {
        truncated = true;

        break;
      }

      if (isHiddenName(entry.name) || entry.isSymbolicLink()) {
        continue;
      }

      const entryPath = path.join(current.dir, entry.name);

      if (entry.isDirectory()) {
        if (current.depth < MAX_DEPTH && !isSkippedDir(entry.name)) {
          pending.push({ dir: entryPath, depth: current.depth + 1 });
        }

        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const kind = kindOf(entry.name);

      if (kind === null) {
        continue;
      }

      try {
        const info = await stat(entryPath);
        const takenMs = takenTimeOf(info);

        items.push({
          kind,
          name: entry.name,
          path: entryPath,
          size: info.size,
          takenAt: new Date(takenMs).toISOString(),
          takenMs,
          updatedMs: info.mtimeMs,
        });
      } catch {
        // 单条读不到就跳过，图库里其余媒体照常展示
      }
    }

    if (items.length >= MAX_ITEMS) {
      truncated = true;

      break;
    }
  }

  items.sort(compareItems);

  return { items, library, truncated };
};

/**
 * 读取本机「照片」图库里的全部图片与视频（自动找 `~/Pictures` 下的图库包）。
 *
 * @throws `PhotosLibraryDeniedError` 没拿到完全磁盘访问权限时
 * @throws `PhotosLibraryMissingError` 这台机器没有图库包时
 */
export const listPhotosLibrary = async (): Promise<PhotosLibraryListing> =>
  scanPhotosLibrary(await photosLibraryRoot());
