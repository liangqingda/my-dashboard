/**
 * 照片图库：把「照片」App 里的全部资产整理成相册页要的清单，只给摘要，不读文件内容。
 *
 * 图库包受系统隐私保护（TCC）：只有「照片」App 自己、以及拿到「完全磁盘访问权限」的进程能读。
 * 文件层（找包、收原片与派生图路径、权限错误）在 `photos-library-files.ts`；这里只拼清单。
 *
 * 清单的三块拼图：
 * - 资产清单（有哪些、拍于何时、原名）：问「照片」App 要（`photos-metadata.ts`），
 *   因为 iCloud「优化存储」下本机只有已下载的少数原片，扫文件会把大部分资产漏掉；
 * - 原片路径：`originals` 里已下载的文件，按 UUID 对上就有全清图和可播放的视频；
 * - 派生图路径：`resources/derivatives` 里的低清 JPEG，没下载原片的资产靠它出缩略图 / 预览。
 *
 * `local` 标出原片是否在本机；未下载的只给派生图，播放要先去「照片」里下载。
 *
 * 媒体字节不在这里出：缩略图 / 整图 / 视频仍走文件页已有的
 * `/api/files/thumb`、`/api/files/image`、`/api/files/content`，那三个接口只认绝对路径。
 */

import { isImageFileName, isVideoFileName } from './files-store.ts';
import { fallbackAssets, photosLibraryRoot, scanLibraryFiles } from './photos-library-files.ts';
import type {
  PhotosLibraryAsset,
  PhotosLibraryFiles,
} from './photos-library-files.ts';
import { readAssetMetadata } from './photos-metadata.ts';

/** 媒体类型：图片 / 视频 */
export type PhotosLibraryKind = 'image' | 'video';

/** 图库里的一条媒体摘要 */
export type PhotosLibraryItem = {
  /** 「照片」App 的资产全 id（`UUID/L0/001`），用来回问它要原片；回落路径下为空串 */
  id: string;
  /** 原始文件名（含扩展名；云端资产来自「照片」App） */
  name: string;
  /** 预览 / 播放用的本地文件：有原片用原片，否则用派生图 */
  path: string;
  /** 媒体类型 */
  kind: PhotosLibraryKind;
  /** 资产体积（字节） */
  size: number;
  /** 拍摄时间（毫秒时间戳） */
  takenMs: number;
  /** 同一份时间的 ISO 文本 */
  takenAt: string;
  /** 最后修改时间（毫秒时间戳），按时间排序的兜底 */
  updatedMs: number;
  /** 原片是否已下载到本机；false 表示只能用低清派生图，视频播不了 */
  local: boolean;
};

/** 一次图库扫描的结果 */
export type PhotosLibraryListing = {
  /** 图库包绝对路径 */
  library: string;
  /** 图片与视频，拍摄时间新的在前 */
  items: PhotosLibraryItem[];
  /** 条目数撞到预算上限：列表不是整份图库 */
  truncated: boolean;
};

/** 一次最多收多少条：再多也不适合整份渲染 */
const MAX_ITEMS = 4000;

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

/** 排序：拍摄时间新的在前，同一时刻按文件名稳定兜底 */
const compareItems = (a: PhotosLibraryItem, b: PhotosLibraryItem): number =>
  b.takenMs - a.takenMs || a.name.localeCompare(b.name, 'zh-Hans-CN');

/** 由三块信息拼出条目：原片优先，缺原片用派生图；两者都没有就跳过 */
const buildItems = (
  assets: readonly PhotosLibraryAsset[],
  files: PhotosLibraryFiles,
): PhotosLibraryItem[] => {
  const items: PhotosLibraryItem[] = [];

  for (const asset of assets) {
    const original = files.originals.get(asset.uuid);
    const derivative = files.derivatives.get(asset.uuid);
    const localPath = original ?? derivative;

    if (localPath === undefined) {
      continue;
    }

    const kind: PhotosLibraryKind =
      kindOf(asset.name) ??
      (original === undefined ? null : kindOf(original)) ??
      'image';

    const takenMs = asset.takenMs > 0 ? asset.takenMs : 0;

    items.push({
      id: asset.id,
      kind,
      local: original !== undefined,
      name: asset.name,
      path: localPath,
      size: asset.size,
      takenAt: new Date(takenMs).toISOString(),
      takenMs,
      updatedMs: takenMs,
    });
  }

  return items;
};

/**
 * 扫一个图库包，给出全部媒体条目。
 *
 * @param library 图库包绝对路径
 * @param assets 「照片」App 的资产元数据；传 null 表示拿不到，回落盘上文件
 */
export const scanPhotosLibrary = async (
  library: string,
  assets: readonly PhotosLibraryAsset[] | null,
): Promise<PhotosLibraryListing> => {
  const files = await scanLibraryFiles(library);
  const source = assets ?? (await fallbackAssets(files));
  const items = buildItems(source, files);

  items.sort(compareItems);

  return {
    items: items.slice(0, MAX_ITEMS),
    library,
    truncated: items.length > MAX_ITEMS,
  };
};

/**
 * 读取本机「照片」图库里的全部图片与视频（自动找 `~/Pictures` 下的图库包）。
 *
 * @throws `PhotosLibraryDeniedError` 没拿到完全磁盘访问权限时
 * @throws `PhotosLibraryMissingError` 这台机器没有图库包时
 */
export const listPhotosLibrary = async (): Promise<PhotosLibraryListing> =>
  scanPhotosLibrary(await photosLibraryRoot(), await readAssetMetadata());
