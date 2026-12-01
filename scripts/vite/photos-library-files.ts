/**
 * 图库包的文件层：找包、按 UUID 收原片与派生图的路径、拿不到 App 元数据时的回落素材。
 *
 * 与 `photos-library.ts` 分工：这一层只管「盘上有哪些文件」，资产清单的拼装与类型在那一边；
 * 权限错误也在这里定义，路由按类型分支回 403。
 */

import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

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

/** 一条用于拼装清单的素材：UUID 对上资产，`id` 用来回问「照片」App 要原片 */
export type PhotosLibraryAsset = {
  /** 资产全 id（`UUID/L0/001`）；回落盘上文件时为空串（那时没有可导出的资产 id） */
  id: string;
  uuid: string;
  name: string;
  takenMs: number;
  size: number;
};

/** 图库包里的两份索引：原片与派生图，键都是大写的 UUID */
export type PhotosLibraryFiles = {
  originals: Map<string, string>;
  derivatives: Map<string, string>;
};

/** 只认这一种包名后缀 */
const LIBRARY_SUFFIX = '.photoslibrary';

/** 递归深度上限（扫描根算 0 层） */
const MAX_DEPTH = 8;

/** 派生图目录（相对图库包） */
const DERIVATIVES_DIR = path.join('resources', 'derivatives');

/** UUID 形状：图库文件名前缀与资产 id 都是这个格式 */
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** 系统隐私保护拦下的读盘错误 */
const isPermissionDenied = (error: unknown): boolean => {
  const code = (error as NodeJS.ErrnoException).code;

  return code === 'EACCES' || code === 'EPERM';
};

/**
 * 同一 UUID 撞到多个文件时的取舍：派生图里 `_102_o` 是较大的那份预览，
 * 比 `_105_c` 之类的缩略图更适合当整屏预览，优先留它。
 *
 * @param name 候选文件名
 * @param kept 已收录的路径；还没收过为 undefined
 */
const prefersOver = (name: string, kept: string | undefined): boolean =>
  kept === undefined || name.includes('_102_') === true;

/** 隐藏项（点开头）不参与扫描 */
const isHiddenName = (name: string): boolean => name.startsWith('.');

/** 原片文件名 → UUID；不像 UUID 的原片跳过 */
const uuidOfOriginal = (name: string): string | null => {
  const stem = name.replace(/\.[^.]*$/, '');

  return UUID_PATTERN.test(stem) ? stem.toUpperCase() : null;
};

/** 派生图文件名（`UUID_4_5005_c.jpeg`）→ UUID */
const uuidOfDerivative = (name: string): string | null => {
  const match = name.match(UUID_PATTERN);

  return match === null ? null : match[0].toUpperCase();
};

/** 取「拍摄 / 落盘时间」：创建时间读得到就用它，读不到回落修改时间 */
const takenTimeOf = (info: {
  birthtimeMs: number;
  mtimeMs: number;
}): number =>
  Number.isFinite(info.birthtimeMs) && info.birthtimeMs > 0
    ? info.birthtimeMs
    : info.mtimeMs;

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

/**
 * 递归收集目录下的媒体文件，按 UUID 建索引。
 *
 * @param root 扫描根
 * @param uuidOf 文件名 → UUID 的推导；不像就跳过
 * @param strict 根目录读不到时抛权限错误（不抛就当空目录）
 */
const collectByUuid = async (
  root: string,
  uuidOf: (name: string) => string | null,
  strict: boolean,
): Promise<Map<string, string>> => {
  const found = new Map<string, string>();
  const pending: { dir: string; depth: number }[] = [{ dir: root, depth: 0 }];

  while (pending.length > 0) {
    const current = pending.shift();

    if (current === undefined) {
      break;
    }

    let entries: Dirent[];

    try {
      entries = await readdir(current.dir, { withFileTypes: true });
    } catch (error) {
      if (strict && current.depth === 0 && isPermissionDenied(error)) {
        throw new PhotosLibraryDeniedError(current.dir);
      }

      continue;
    }

    for (const entry of entries) {
      if (isHiddenName(entry.name) || entry.isSymbolicLink()) {
        continue;
      }

      const entryPath = path.join(current.dir, entry.name);

      if (entry.isDirectory()) {
        if (current.depth < MAX_DEPTH) {
          pending.push({ dir: entryPath, depth: current.depth + 1 });
        }

        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const uuid = uuidOf(entry.name);

      if (uuid !== null && prefersOver(entry.name, found.get(uuid))) {
        found.set(uuid, entryPath);
      }
    }
  }

  return found;
};

/**
 * 扫一个图库包里的原片与派生图。
 *
 * @throws `PhotosLibraryDeniedError` 原片目录读不到（通常是没授权）时
 */
export const scanLibraryFiles = async (
  library: string,
): Promise<PhotosLibraryFiles> => {
  const originals = await collectByUuid(
    path.join(library, 'originals'),
    uuidOfOriginal,
    true,
  );
  const derivatives = await collectByUuid(
    path.join(library, DERIVATIVES_DIR),
    uuidOfDerivative,
    false,
  );

  return { derivatives, originals };
};

/**
 * 拿不到「照片」App 元数据时的回落素材：直接用盘上的文件，名字取文件名、时间取文件时间。
 *
 * @param files 原片与派生图索引
 */
export const fallbackAssets = async (
  files: PhotosLibraryFiles,
): Promise<PhotosLibraryAsset[]> => {
  const byUuid = new Map<string, PhotosLibraryAsset>();

  for (const [uuid, filePath] of [
    ...files.originals.entries(),
    ...files.derivatives.entries(),
  ]) {
    /** 原片排在前：同一资产两处都有时只留原片这一条 */
    if (byUuid.has(uuid)) {
      continue;
    }

    try {
      const info = await stat(filePath);

      byUuid.set(uuid, {
        id: '',
        name: path.basename(filePath),
        size: info.size,
        takenMs: takenTimeOf(info),
        uuid,
      });
    } catch {
      // 单条读不到就跳过，其余照常展示
    }
  }

  return [...byUuid.values()];
};
