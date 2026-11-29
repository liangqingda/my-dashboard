/**
 * 图片文件的读取侧能力：把本机图片整份读给浏览器做预览。
 *
 * 与 `files-media.ts` 同一层定位：只做路径校验、MIME 判定与错误归类，路由壳只拼响应。
 * 这里只放图片——内容接口不接受任意文件，免得把目录里其它文件也变成可下载的 URL。
 * 图片不需要 Range（不是流式播放），整份返回即可。
 * 预览入口是 `browserImageFile`：浏览器（Chromium 内核）解不了 HEIC / HEIF / TIFF，
 * 这类图先转一份 JPEG 再给，转好的文件按「路径 + 体积 + 修改时间」缓存在临时目录。
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

// 显式 `.ts`：单测用 Node 原生类型剥离直接跑这一层，不经过 Vite 的 `.js → .ts` 解析
import { ensureLocalDownloaded } from './files-cloud.ts';
import { isImageFileName } from './files-store.ts';

const execFileAsync = promisify(execFile);

/** 预览派生图缓存目录：与列表缩略图分开——这里只换编码，不缩到瓦片尺寸 */
const PREVIEW_CACHE_DIR = path.join(tmpdir(), 'my-dashboard-previews');

/** 转成 JPEG 的长边上限：6016 的原图按 4096 给预览已经够看清细节，再大只是白传字节 */
const PREVIEW_MAX_SIDE = 4096;

/** 浏览器能直接解码的 MIME；其余（HEIC / HEIF / TIFF）先转一份 JPEG 再给预览 */
const BROWSER_DECODABLE: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/avif',
]);

/** 图片扩展名 → MIME；认不出的一律 `application/octet-stream`，让浏览器按嗅探处理 */
const IMAGE_MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.avif': 'image/avif',
};

/** 打开一张图片的结果：路径、体积、MIME、修改时间（派生图按它判缓存是否过期） */
export type ImageFile = {
  /** 校验后的文件绝对路径 */
  path: string;
  /** 文件字节数 */
  size: number;
  /** 给响应头的 Content-Type */
  mime: string;
  /** 修改时间（毫秒）：预览派生图的缓存键要它 */
  updatedMs: number;
};

/** 带 `code` 的错误：路由壳据此归类成 HTTP 状态码 */
const withCode = (message: string, code: string): Error => {
  const error = new Error(message) as Error & { code?: string };

  error.code = code;

  return error;
};

/** 取 Node 错误上的 `code`；不是错误对象时返回空串 */
const errorCode = (error: unknown): string =>
  error && typeof error === 'object' && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';

/**
 * 校验一个图片文件入参：必须是绝对路径、必须存在、必须是常规文件、扩展名必须属于图片分类。
 * 相对路径不收——拼到进程 cwd 上读到的文件不是用户点的那一个。
 */
export const openImageFile = async (input: string): Promise<ImageFile> => {
  const trimmed = input.trim();

  if (!trimmed) {
    throw withCode('缺少图片路径', 'ENOENT');
  }

  if (!path.isAbsolute(trimmed)) {
    throw withCode('图片路径必须是绝对路径', 'EINVAL');
  }

  const filePath = path.resolve(trimmed);

  if (!isImageFileName(path.basename(filePath))) {
    throw withCode('只提供图片文件，其它类型不走图片接口', 'EINVAL');
  }

  let info;

  try {
    info = await stat(filePath);
  } catch (error) {
    const code = errorCode(error) || 'ENOENT';

    throw withCode(
      code === 'ENOENT' ? `图片不存在：${filePath}` : '读取图片失败',
      code,
    );
  }

  if (!info.isFile()) {
    throw withCode('图片路径不是常规文件', 'EINVAL');
  }

  // iCloud 占位文件：先把字节拉回本地再读，否则拿到的是空壳、浏览器解不出图
  await ensureLocalDownloaded(filePath);

  const refreshed = await stat(filePath);

  return {
    mime:
      IMAGE_MIME_BY_EXTENSION[path.extname(filePath).toLowerCase()] ??
      'application/octet-stream',
    path: filePath,
    size: refreshed.size,
    updatedMs: refreshed.mtimeMs,
  };
};

/**
 * 预览要读的那一份图：浏览器（Chromium 内核）解不了 HEIC / HEIF / TIFF，
 * 直接给原字节会是一张空白；这类图先用 `sips` 转一份 JPEG 再给。
 * 转好的文件按「路径 + 体积 + 修改时间」缓存在临时目录，同一张图只转一次。
 *
 * 只换编码、不换语义：读的仍是同一张图，裁剪 / 设墙纸这类「拿原文件」的动作不走这里。
 */
export const browserImageFile = async (input: string): Promise<ImageFile> => {
  const image = await openImageFile(input);

  if (BROWSER_DECODABLE.has(image.mime)) {
    return image;
  }

  const key = createHash('sha1')
    .update(`${image.path}:${image.size}:${Math.round(image.updatedMs)}:${PREVIEW_MAX_SIDE}`)
    .digest('hex')
    .slice(0, 16);
  const out = path.join(PREVIEW_CACHE_DIR, `${key}.jpg`);

  try {
    const cached = await stat(out);

    if (cached.size > 0) {
      return {
        mime: 'image/jpeg',
        path: out,
        size: cached.size,
        updatedMs: cached.mtimeMs,
      };
    }
  } catch {
    /* 没缓存就按下面的流程转一份 */
  }

  await mkdir(PREVIEW_CACHE_DIR, { recursive: true });

  try {
    await execFileAsync(
      'sips',
      [
        '-s',
        'format',
        'jpeg',
        '-s',
        'formatOptions',
        '80',
        '-Z',
        String(PREVIEW_MAX_SIDE),
        image.path,
        '--out',
        out,
      ],
      { timeout: 30_000 },
    );
  } catch {
    throw withCode('这张图片转不成浏览器能显示的格式', 'EIO');
  }

  let converted;

  try {
    converted = await stat(out);
  } catch {
    converted = null;
  }

  if (converted === null || converted.size === 0) {
    throw withCode('这张图片转不成浏览器能显示的格式', 'EIO');
  }

  return {
    mime: 'image/jpeg',
    path: out,
    size: converted.size,
    updatedMs: converted.mtimeMs,
  };
};
