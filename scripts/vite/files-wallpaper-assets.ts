/**
 * 系统墙纸的高清素材：本机只有 214×130 预览图时，替「系统设置」把素材下下来。
 *
 * 系统把每张内置墙纸的高清图放在 mobile asset 里，只在「系统设置 → 墙纸」里选中它时
 * 才按需下载，文件页没有任何入口能触发那一步。好在清单就在本机：
 * `/System/Library/AssetsV2/com_apple_MobileAsset_DesktopPicture/com_apple_MobileAsset_DesktopPicture.xml`
 * 里逐条写着 `DesktopPictureID`（与 `.madesktop` 的 `mobileAssetID` 一致）、`_DownloadSize`、
 * zip 的完整地址与 SHA-1 校验值。这里按同一份清单取素材——校验值来自 root-owned 的系统文件，
 * 和系统自己下的是同一份字节。
 *
 * 缓存放 `~/Library/Caches/my-dashboard/wallpaper-assets`（见 `files-cache.ts`）：每条墙纸
 * 一个目录，`AssetData/` 下放解出来的 heic；zip 校验完即删，不留整包。解出来的 heic 就是
 * macOS 自己的墙纸格式（`/System/Library/Desktop Pictures/Sonoma.heic` 同一种），直接可以设。
 * 不落 `os.tmpdir()`：设过的墙纸系统只记绝对路径，temp 被清掉那张桌面就失效了。
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  utimes,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { cacheRoot, pruneCache } from './files-cache.ts';
import { parseXmlPlist } from './xml-plist.ts';

const execFileAsync = promisify(execFile);

/** Apple 的墙纸 mobile asset 清单：解不开时当作「没有下载地址」，只在预览图上工作 */
const CATALOG_PATH =
  '/System/Library/AssetsV2/com_apple_MobileAsset_DesktopPicture/com_apple_MobileAsset_DesktopPicture.xml';

/** 素材缓存根：每条墙纸一个 `<清单 ID>/AssetData/` 子目录 */
const CACHE_ROOT = cacheRoot('wallpaper-assets');

/** 单张素材的体积上限：超过它就不在文件页里下（本机清单最大的一张是 138 MB） */
const MAX_ASSET_BYTES = 400 * 1024 * 1024;

/** 缓存总预算：超了按「最久没动过」删整条，别让墙纸缓存涨到几个 G */
const MAX_CACHE_BYTES = 500 * 1024 * 1024;

/** 一次下载的等待上限：138 MB 在慢网也要几分钟 */
const DOWNLOAD_TIMEOUT_MS = 300_000;

/** 清单里一条墙纸的下载信息 */
export type WallpaperAssetInfo = {
  /** 清单 ID，与描述文件的 `mobileAssetID` 相同 */
  id: string;
  /** zip 的字节数：确认层用它告诉用户要下多少 */
  bytes: number;
  /** zip 的完整地址 */
  url: string;
  /** 清单里的 SHA-1（base64）；清单缺这一项时为 null，此时不校验 */
  sha1: string | null;
};

/** 带 `code` 的错误：路由壳据此归类成 HTTP 状态码 */
const withCode = (message: string, code: string): Error => {
  const error = new Error(message) as Error & { code?: string };

  error.code = code;

  return error;
};

/** 取命令 / 网络错误的描述文本，拼一句能读懂的失败原因 */
const errorText = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return '';
};

/**
 * 把清单（`parseXmlPlist` 的结果）收成「ID → 下载信息」。
 * 缺字段的条目直接跳过：宁可当作没有下载地址，也不拿一条半截信息去拼 URL。
 */
export const parseAssetCatalog = (
  parsed: unknown,
): Map<string, WallpaperAssetInfo> => {
  const catalog = new Map<string, WallpaperAssetInfo>();
  const assets = (parsed as { Assets?: unknown } | null)?.Assets;

  if (!Array.isArray(assets)) {
    return catalog;
  }

  for (const asset of assets) {
    if (!asset || typeof asset !== 'object') {
      continue;
    }

    const record = asset as Record<string, unknown>;
    const id = record.DesktopPictureID;
    const bytes = record._DownloadSize;
    const base = record.__BaseURL;
    const relative = record.__RelativePath;

    if (
      typeof id !== 'string' ||
      typeof bytes !== 'number' ||
      typeof base !== 'string' ||
      typeof relative !== 'string'
    ) {
      continue;
    }

    catalog.set(id, {
      id,
      bytes,
      sha1: typeof record._Measurement === 'string' ? record._Measurement : null,
      url: `${base}${relative}`,
    });
  }

  return catalog;
};

/**
 * 读清单：清单是 XML plist，自带 `<data>` 块，`plutil` 转不成 JSON，
 * 这里用自己的小解析器直读（见 `xml-plist.ts`）。
 * 读不到（旧系统没这份清单、文件被删）就返回空表——调用方只会在预览图上停留。
 */
const loadCatalog = async (): Promise<Map<string, WallpaperAssetInfo>> => {
  try {
    return parseAssetCatalog(
      parseXmlPlist(await readFile(CATALOG_PATH, 'utf8')),
    );
  } catch {
    return new Map();
  }
};

/** 清单只解析一次：列表里每条描述文件都要查它，重复解析没必要 */
let catalogTask: Promise<Map<string, WallpaperAssetInfo>> | null = null;

const catalog = (): Promise<Map<string, WallpaperAssetInfo>> => {
  catalogTask ??= loadCatalog();

  return catalogTask;
};

/** 按清单 ID 查下载信息；清单里没有这张墙纸时返回 null */
export const wallpaperAssetInfo = async (
  id: string,
): Promise<WallpaperAssetInfo | null> =>
  (await catalog()).get(id) ?? null;

/** 缓存目录名：清单 ID 里可能出现任何字符，只留安全字符 */
const cacheDirFor = (id: string): string =>
  path.join(CACHE_ROOT, id.replace(/[^\w. -]/g, '_'));

/**
 * 素材目录里那张图：包里只有一张图（外加 `Info.plist`），取第一个非 plist 的常规文件。
 * 挑错了也不用在这里判——下游 `openImageFile` 会按扩展名校验，挑不出图就报错。
 */
const pickAssetImage = async (dir: string): Promise<string | null> => {
  let entries;

  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  const file = entries.find(
    (entry) =>
      entry.isFile() &&
      !entry.name.startsWith('.') &&
      !entry.name.toLowerCase().endsWith('.plist'),
  );

  return file === undefined ? null : path.join(dir, file.name);
};

/**
 * 已经下过的素材：返回 `AssetData` 下那张图的绝对路径，没下过 / 读不到返回 null。
 * 列表与缩略图靠它把「有全尺寸图」的判断延伸到我们自己下的那一份。
 */
export const findDownloadedAsset = async (
  id: string,
): Promise<string | null> => pickAssetImage(path.join(cacheDirFor(id), 'AssetData'));

/** 解包后找那张图：先看 `AssetData/`，再按一层子目录兜底（清单的包结构偶有变化） */
const findImageIn = async (dir: string): Promise<string | null> => {
  const direct = await pickAssetImage(path.join(dir, 'AssetData'));

  if (direct !== null) {
    return direct;
  }

  let entries;

  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const hit = await pickAssetImage(path.join(dir, entry.name));

    if (hit !== null) {
      return hit;
    }
  }

  return null;
};

/** 同一张墙纸只下一次：并发点击共用这一个 Promise */
const downloads = new Map<string, Promise<string>>();

/** 真正下载 / 校验 / 解包：失败抛带 `code` 的错误，调用方把名字补进文案 */
const downloadAsset = async (info: WallpaperAssetInfo): Promise<string> => {
  if (info.bytes > MAX_ASSET_BYTES) {
    throw withCode(
      `这张墙纸的素材有 ${Math.round(info.bytes / 1024 / 1024)} MB，超出文件页的下载上限`,
      'EINVAL',
    );
  }

  const dir = cacheDirFor(info.id);
  const zipPath = path.join(dir, 'asset.zip');
  const unpackDir = path.join(dir, 'unpacked');

  await mkdir(dir, { recursive: true });

  let bytes: Buffer;

  try {
    const response = await fetch(info.url, {
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`CDN 返回 ${response.status}`);
    }

    bytes = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    throw withCode(
      `下载墙纸素材失败：${errorText(error) || '网络不可用'}`,
      'EIO',
    );
  }

  if (info.sha1 !== null) {
    const digest = createHash('sha1').update(bytes).digest('base64');

    if (digest !== info.sha1) {
      throw withCode('下载的墙纸素材校验不通过，已丢弃', 'EIO');
    }
  }

  try {
    await writeFile(zipPath, bytes);
    await execFileAsync('ditto', ['-x', '-k', zipPath, unpackDir], {
      timeout: 120_000,
    });

    const image = await findImageIn(unpackDir);

    if (image === null) {
      throw withCode('素材包里没有图片，已丢弃', 'EIO');
    }

    const target = path.join(dir, 'AssetData', path.basename(image));

    await mkdir(path.dirname(target), { recursive: true });
    await rename(image, target);

    return target;
  } catch (error) {
    throw error instanceof Error && 'code' in error
      ? error
      : withCode(`解包墙纸素材失败：${errorText(error)}`, 'EIO');
  } finally {
    await rm(zipPath, { force: true }).catch(() => undefined);
    await rm(unpackDir, { force: true, recursive: true }).catch(
      () => undefined,
    );
  }
};

/**
 * 取这张墙纸的全尺寸素材：已下过直接给缓存路径；没下过就按清单下载、校验、解包。
 * 清单里没有这条、下载失败、校验不过都抛带 `code` 的错误。
 */
export const downloadWallpaperAsset = async (id: string): Promise<string> => {
  const cached = await findDownloadedAsset(id);

  if (cached !== null) {
    return cached;
  }

  const info = await wallpaperAssetInfo(id);

  if (info === null) {
    throw withCode(
      '系统墙纸清单里没有这张墙纸的下载地址，只能先去「系统设置 → 墙纸」里选中它',
      'ENOENT',
    );
  }

  const pending = downloads.get(id);

  if (pending !== undefined) {
    return pending;
  }

  const task = downloadAsset(info)
    .then(async (target) => {
      // 下完顺手收一收：新下这条是最新的，不会被自己删掉
      await pruneCache(CACHE_ROOT, MAX_CACHE_BYTES).catch(() => undefined);

      return target;
    })
    .finally(() => {
      downloads.delete(id);
    });

  downloads.set(id, task);

  return task;
};

/**
 * 设墙纸用的那一份：素材是 HEIC，系统读得懂，但走 `imageFile` 配置时最稳的是 JPEG。
 * 转一份全尺寸 JPEG 放在素材旁边（转换比 HEIC 的修改时间新才算有效），下次直接复用。
 * 转不出来抛带 `code` 的错误——宁可报错也不用一张没校验过的图去铺桌面。
 */
export const downloadWallpaperImage = async (id: string): Promise<string> => {
  const source = await downloadWallpaperAsset(id);
  const target = path.join(path.dirname(source), 'wallpaper.jpg');

  try {
    const [sourceInfo, targetInfo] = await Promise.all([
      stat(source),
      stat(target),
    ]);

    if (targetInfo.size > 0 && targetInfo.mtimeMs >= sourceInfo.mtimeMs) {
      // 记一次「用过」：缓存按最久没动过淘汰，设墙纸这一刻就是它最该被记住的时候
      await utimes(target, new Date(), new Date()).catch(() => undefined);

      return target;
    }
  } catch {
    /* 没转过的就照下面的流程转一份 */
  }

  try {
    await execFileAsync(
      'sips',
      ['-s', 'format', 'jpeg', '-s', 'formatOptions', '90', source, '-o', target],
      { timeout: 120_000 },
    );
  } catch (error) {
    throw withCode(`转换墙纸图片失败：${errorText(error)}`, 'EIO');
  }

  return target;
};

/** 预热清单：服务起来就在后台解析一次，第一次点按钮时不必等解析 */
export const warmWallpaperAssets = (): void => {
  catalogTask ??= loadCatalog();
};
