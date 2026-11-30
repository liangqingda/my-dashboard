/**
 * 相册：递归扫描一个目录里的图片与视频，只给摘要，不读文件内容。
 *
 * 与文件页共用同一套路径校验（`resolveDir`）与错误归类（`toReadError` / `statusForReadError`），
 * 媒体字节仍走文件页已有的 `/api/files/image`、`/api/files/content`、`/api/files/thumb`，
 * 这里不重复实现取图 / 读流。
 *
 * 扫描口径：
 * - 只看扩展名归类（与文件页同一份 `isImageFileName` / `isVideoFileName`），符号链接与隐藏项跳过；
 * - 不进入图库 / 应用包这类目录（`.photoslibrary`、`.app` 等），它们不是相册自己的层级，
 *   而且系统图库受 TCC 保护，读进去只会撞权限错误；
 * - 有预算上限：条目数或递归深度封顶，超过就标记 `truncated`，不让一次进页面扫整块硬盘。
 *
 * 时间口径：取文件的创建时间（`birthtimeMs`），读不到才回落修改时间；照片按「拍摄 / 落盘时间」
 * 分年分月比按修改时间接近相册习惯，且不依赖 EXIF 解析。
 */

import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import type { Dirent } from 'node:fs';

import {
  isImageFileName,
  isVideoFileName,
  resolveDir,
  toReadError,
} from './files-store.ts';

/** 一条相册媒体：图片或视频 */
export type AlbumMediaKind = 'image' | 'video';

/** 相册里的一条媒体摘要 */
export type AlbumItem = {
  /** 文件名（含扩展名） */
  name: string;
  /** 文件绝对路径 */
  path: string;
  /** 媒体类型：图片 / 视频 */
  kind: AlbumMediaKind;
  /** 文件体积（字节） */
  size: number;
  /** 拍摄 / 落盘时间（毫秒时间戳）：创建时间优先，读不到回落修改时间 */
  takenMs: number;
  /** 同一份时间的 ISO 文本 */
  takenAt: string;
  /** 最后修改时间（毫秒时间戳），按时间排序的兜底 */
  updatedMs: number;
};

/** 一次相册扫描的结果 */
export type AlbumListing = {
  /** 实际扫描的目录绝对路径 */
  dir: string;
  /** 目录名（不含路径） */
  name: string;
  /** 图片与视频，按 `takenMs` 新的在前 */
  items: AlbumItem[];
  /** 条目数或递归深度撞到预算上限：列表不是这个目录的全部内容 */
  truncated: boolean;
};

/** 一次最多收多少条：再多就不适合整份渲染，也不该在进页面时扫 */
const MAX_ITEMS = 4000;

/** 递归深度上限（根目录算 0 层） */
const MAX_DEPTH = 8;

/** 不进入的包目录后缀：图库、应用包、插件这类不是相册自己的层级 */
const SKIPPED_PACKAGE_SUFFIXES: readonly string[] = [
  '.photoslibrary',
  '.photolibrary',
  '.app',
  '.bundle',
  '.framework',
  '.plugin',
  '.kext',
];

/** 未指定目录时的默认相册：用户主目录下的「图片」 */
export const defaultAlbumDir = (): string => path.join(homedir(), 'Pictures');

/** 隐藏项（点开头）不参与扫描 */
const isHiddenName = (name: string): boolean => name.startsWith('.');

/** 包目录按后缀跳过：不往里读，也不把它们算成一条媒体 */
const isSkippedPackage = (name: string): boolean => {
  const lower = name.toLowerCase();

  return SKIPPED_PACKAGE_SUFFIXES.some((suffix) => lower.endsWith(suffix));
};

/** 按扩展名给出媒体类型；不是图片 / 视频返回 null */
const mediaKindOf = (name: string): AlbumMediaKind | null => {
  if (isImageFileName(name)) {
    return 'image';
  }

  if (isVideoFileName(name)) {
    return 'video';
  }

  return null;
};

/** 取「拍摄 / 落盘时间」：创建时间读得到就用它，读不到回落修改时间 */
const takenTimeOf = (info: {
  birthtimeMs: number;
  mtimeMs: number;
}): number =>
  Number.isFinite(info.birthtimeMs) && info.birthtimeMs > 0
    ? info.birthtimeMs
    : info.mtimeMs;

/** 扫完一批后的排序：时间新的在前，同一时刻按文件名稳定兜底 */
const compareAlbumItems = (a: AlbumItem, b: AlbumItem): number =>
  b.takenMs - a.takenMs || a.name.localeCompare(b.name, 'zh-Hans-CN');

/** 读一层目录；子目录读不到按空目录处理，不拖垮同级其它目录 */
const readEntries = async (dir: string): Promise<Dirent[]> => {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  };
};

/**
 * 扫描一个目录下所有图片与视频（递归）。
 *
 * @param input 目录路径：绝对路径或 `~` 开头；空串回落默认相册目录
 * @throws 根目录读不到时抛 `toReadError` 归好类的原因，子目录失败只跳过那一支
 */
export const listAlbum = async (input: string): Promise<AlbumListing> => {
  const root = resolveDir(input.trim() || defaultAlbumDir());

  /** 先确认根目录可读：EACCES / ENOENT 要让页面直接看到原因，而不是空列表 */
  try {
    await readdir(root, { withFileTypes: true });
  } catch (error) {
    throw toReadError(error, root);
  }

  const items: AlbumItem[] = [];
  let truncated = false;
  /** 待扫目录：按层往下走，先扫浅层，撞预算时留下的空档最少 */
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
        if (
          current.depth < MAX_DEPTH &&
          !isSkippedPackage(entry.name)
        ) {
          pending.push({ dir: entryPath, depth: current.depth + 1 });
        }

        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const kind = mediaKindOf(entry.name);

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
        // 单条读不到就跳过，相册里其余媒体照常展示
      }
    }

    if (items.length >= MAX_ITEMS) {
      truncated = true;

      break;
    }
  }

  items.sort(compareAlbumItems);

  return {
    dir: root,
    items,
    name: path.basename(root),
    truncated,
  };
};
