/**
 * 系统墙纸目录：把 macOS 内置墙纸的 `.madesktop` 读成文件页能用的图片条目。
 *
 * 系统把每张内置墙纸写成一份 plist：名字、预览图路径（`.thumbnails/` 里 214×130 的 heic）、
 * 是否随昼夜变化、声明尺寸（6016×6016）。真正的全尺寸素材是 mobile asset，选中时才由系统下载，
 * 下载前磁盘上只有预览图——所以「有没有全尺寸图」要按磁盘现状判断，不能只看描述文件的尺寸。
 *
 * 与 `files-store.ts` / `files-images.ts` 同一层定位：只做 XML 解析与路径解析，
 * 列表、缩略图、预览、设墙纸各自决定怎么用这一份结果。
 */

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import { findDownloadedAsset, wallpaperAssetInfo } from './files-wallpaper-assets.ts';

/** 系统墙纸目录：只有在这里才把 `.madesktop` 当墙纸（新系统路径与旧系统路径） */
const WALLPAPER_DIRS: readonly string[] = [
  '/System/Library/Desktop Pictures',
  '/Library/Desktop Pictures',
];

/** 描述文件后缀 */
const DESCRIPTOR_SUFFIX = '.madesktop';

/** 预览图目录：描述文件没写 `thumbnailPath` 时按 `<墙纸名>.heic` 去这里找 */
const PREVIEW_DIR = '.thumbnails';

/** 与描述文件同名的全尺寸图后缀，按顺序找：命中第一个就算这张墙纸下过载 */
const FULL_IMAGE_SUFFIXES: readonly string[] = ['.heic', '.heif', '.jpg', '.jpeg', '.png'];

/** 描述文件里这一层 `<dict>` 的键值：只认 string / real / true / false 四种值 */
type PlistValues = Map<string, string | number | boolean>;

/** 一张系统墙纸的磁盘现状 */
export type SystemWallpaper = {
  /** 描述文件绝对路径：列表里这一条条目的 `path` 就是它 */
  descriptorPath: string;
  /** 墙纸名：描述文件名去掉 `.madesktop`，与系统设置里显示的一致 */
  name: string;
  /** 预览图绝对路径（`*.heic`，仅为预览图，不是全尺寸素材） */
  previewPath: string;
  /**
   * 本机可用的全尺寸图：同目录的同名图，或我们按 mobile asset 清单替系统下的那一份；
   * 都没下载时为 null。
   */
  fullImagePath: string | null;
  /** 清单 ID（`mobileAssetID`）：下载高清素材时按它查地址 */
  assetId: string;
  /** 清单里的 zip 体积（字节）；已经全尺寸在本地、或清单查不到时为 null */
  assetBytes: number | null;
  /** 缩略图 / 预览该读的那一张：有全尺寸图就用全尺寸，否则用预览图 */
  sourcePath: string;
  /** 随昼夜 / 日出日落变化 */
  dynamic: boolean;
  /** 系统声明的原尺寸宽（描述文件里的值，不是预览图的实际像素） */
  width: number;
  /** 系统声明的原尺寸高 */
  height: number;
  /** `sourcePath` 的字节数：列表摘要用 */
  size: number;
};

/** 设墙纸时的素材取向：准备好了 / 本机只有预览图 */
export type WallpaperAsset =
  | { kind: 'source'; path: string }
  | { kind: 'preview-only'; name: string; assetId: string };

/** XML 实体还原：描述文件里的路径可能带 `&amp;` 这类转义 */
const decodeEntities = (value: string): string =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/**
 * 读一层 `<dict>` 的键值。`.madesktop` 是 Apple 固定模板（key + string / real / true / false），
 * 这里只做逐对提取，不追求通用 plist 解析：认不出的结构自然读不出值，调用方按「没这一项」办。
 */
const readPlistValues = (xml: string): PlistValues => {
  const values: PlistValues = new Map();
  const entryPattern =
    /<key>([^<]*)<\/key>\s*(?:<string>([^<]*)<\/string>|<real>([^<]*)<\/real>|<(true|false)\s*\/>)/g;

  for (const match of xml.matchAll(entryPattern)) {
    const key = decodeEntities(match[1]);
    const [, , text, real, bool] = match;

    if (text !== undefined) {
      values.set(key, decodeEntities(text));
      continue;
    }

    if (real !== undefined) {
      const number = Number(real);

      if (Number.isFinite(number)) {
        values.set(key, number);
      }

      continue;
    }

    if (bool !== undefined) {
      values.set(key, bool === 'true');
    }
  }

  return values;
};

/** 去掉结尾的分隔符：`/System/Library/Desktop Pictures/` 与不带斜杠的写法要算同一个目录 */
const trimSlashes = (dir: string): string => dir.replace(/\/+$/, '') || '/';

/** 这个目录是不是系统墙纸目录 */
export const isSystemWallpaperDir = (dir: string): boolean =>
  WALLPAPER_DIRS.includes(trimSlashes(dir));

/** 这个文件名是不是墙纸描述文件 */
export const isWallpaperDescriptor = (name: string): boolean =>
  name.toLowerCase().endsWith(DESCRIPTOR_SUFFIX);

/** 一个路径，常规文件在才算；否则 null（描述文件里的路径可能指向已被系统删掉的素材） */
const regularFile = async (target: string): Promise<string | null> => {
  try {
    const info = await stat(target);

    return info.isFile() ? target : null;
  } catch {
    return null;
  }
};

/** 依次试几个候选路径，返回第一个存在的常规文件 */
const firstExisting = async (candidates: readonly string[]): Promise<string | null> => {
  for (const candidate of candidates) {
    const found = await regularFile(candidate);

    if (found !== null) {
      return found;
    }
  }

  return null;
};

/**
 * 读一张系统墙纸。不是墙纸目录里的 `.madesktop`、读不出内容、连预览图都没有时返回 null——
 * 调用方把这种文件当普通文件处理，不硬塞成图片条目。
 */
export const readSystemWallpaper = async (
  descriptorPath: string,
): Promise<SystemWallpaper | null> => {
  const dir = path.dirname(descriptorPath);

  if (!isSystemWallpaperDir(dir) || !isWallpaperDescriptor(descriptorPath)) {
    return null;
  }

  const name = path.basename(descriptorPath, DESCRIPTOR_SUFFIX);

  let xml: string;

  try {
    xml = await readFile(descriptorPath, 'utf8');
  } catch {
    return null;
  }

  const values = readPlistValues(xml);
  const declaredThumbnail = values.get('thumbnailPath');
  const previewPath = await firstExisting([
    ...(typeof declaredThumbnail === 'string' && path.isAbsolute(declaredThumbnail)
      ? [declaredThumbnail]
      : []),
    path.join(dir, PREVIEW_DIR, `${name}.heic`),
  ]);

  if (previewPath === null) {
    return null;
  }

  const declaredId = values.get('mobileAssetID');
  const assetId =
    typeof declaredId === 'string' && declaredId.length > 0 ? declaredId : name;
  const fullImagePath =
    (await firstExisting(
      FULL_IMAGE_SUFFIXES.map((suffix) => path.join(dir, `${name}${suffix}`)),
    )) ?? (await findDownloadedAsset(assetId));
  const assetBytes =
    fullImagePath === null
      ? ((await wallpaperAssetInfo(assetId))?.bytes ?? null)
      : null;
  const sourcePath = fullImagePath ?? previewPath;

  let size = 0;

  try {
    size = (await stat(sourcePath)).size;
  } catch {
    /* 读不到体积就按 0 给：列表照常出这一条，只是不显示大小 */
  }

  const declaredWidth = values.get('width');
  const declaredHeight = values.get('height');

  return {
    assetBytes,
    assetId,
    descriptorPath,
    fullImagePath,
    name,
    previewPath,
    size,
    sourcePath,
    dynamic: values.get('isDynamic') === true,
    width: typeof declaredWidth === 'number' ? declaredWidth : 0,
    height: typeof declaredHeight === 'number' ? declaredHeight : 0,
  };
};

/**
 * 把墙纸描述文件的路径换成真正能读字节的图片路径：有全尺寸图用全尺寸，否则用预览图。
 * 不是系统墙纸目录里的 `.madesktop` 就原样返回，让下游按普通路径处理（该 404 就 404）。
 */
export const wallpaperImageSource = async (input: string): Promise<string> => {
  const trimmed = input.trim();

  if (!trimmed || !isWallpaperDescriptor(trimmed)) {
    return input;
  }

  const wallpaper = await readSystemWallpaper(path.resolve(trimmed));

  return wallpaper === null ? input : wallpaper.sourcePath;
};

/**
 * 设墙纸要用的素材：只有描述文件且本机没有全尺寸图时返回 `preview-only`，
 * 其余（普通图片 / 已下载的墙纸）交给调用方按图片路径处理；不是描述文件返回 null。
 */
export const resolveWallpaperAsset = async (
  input: string,
): Promise<WallpaperAsset | null> => {
  const trimmed = input.trim();

  if (!isWallpaperDescriptor(trimmed)) {
    return null;
  }

  const wallpaper = await readSystemWallpaper(path.resolve(trimmed));

  if (wallpaper === null) {
    return null;
  }

  return wallpaper.fullImagePath === null
    ? { kind: 'preview-only', assetId: wallpaper.assetId, name: wallpaper.name }
    : { kind: 'source', path: wallpaper.fullImagePath };
};
