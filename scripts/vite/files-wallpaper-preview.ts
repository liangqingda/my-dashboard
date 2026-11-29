/**
 * 系统墙纸的「预览媒体」：浏览器解不了 HEIC，多帧的 HEIC 更是一张空白。
 *
 * 系统墙纸有几张其实是**一张图里存了好几帧**（随昼夜 / 日出日落的渐变），`isDynamic` 为 true 的都算。
 * `sips` 只会取第一帧，所以这里另起一个原生小助手（ImageIO）逐帧读出、缩到 1200px：
 * 单帧给 JPEG；多帧写成**循环 GIF**——浏览器拿 `<img>` 就能自动播放，图片预览弹窗不用为「动图」
 * 再加一套播放器（WebP 动画更小，但 macOS 只有解码器、没有编码器）。
 *
 * 本机还没下高清素材的墙纸（盘上只有 214×130 预览图）先按 mobile asset 清单下一份，
 * 再转预览：预览的清晰度与「有没有素材」是同一件事，没必要让用户先看到一张糊图。
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

// 显式 `.ts`：单测用 Node 原生类型剥离直接跑这一层，不经过 Vite 的 `.js → .ts` 解析
import { cacheRoot, pruneCache } from './files-cache.ts';
import type { ImageFile } from './files-images.ts';
import { downloadWallpaperAsset } from './files-wallpaper-assets.ts';
import { readSystemWallpaper } from './files-system-wallpapers.ts';

const execFileAsync = promisify(execFile);

/** 原生助手与源码：与换墙纸的助手共用同一个缓存目录，编译一次就够 */
const CACHE_DIR = path.join(
  process.cwd(),
  'node_modules',
  '.cache',
  'my-dashboard-files',
);
const BINARY_PATH = path.join(CACHE_DIR, 'wallpaper-preview');
const SOURCE_PATH = path.join(CACHE_DIR, 'wallpaper-preview.swift');

/** 转好的预览图：一张一兆上下，按「源图 + 体积 + 修改时间」复用（落点见 `files-cache.ts`） */
const PREVIEW_DIR = cacheRoot('wallpaper-previews');

/** 预览缓存总预算：一张一兆上下，留 100 MB 够看几十张墙纸 */
const MAX_CACHE_BYTES = 100 * 1024 * 1024;

/** 预览图长边：弹窗里放大到 5 倍也够看，再大只是白等转码 */
const PREVIEW_MAX_SIDE = 1200;

/** 多帧 GIF 一轮循环的秒数：帧多就每帧短一点，整体节奏与系统渐变一致 */
const LOOP_SECONDS = 8;

/** 转一张预览的上限：8 帧 6016×6016 逐帧解一次，慢的机器也给足余量 */
const CONVERT_TIMEOUT_MS = 120_000;

/**
 * 取帧 / 缩图 / 写媒体的原生助手：`<heic> <outBase> <maxSide> <loopSeconds>`，
 * 多帧写 `<outBase>.gif`、单帧写 `<outBase>.jpg`，最后一行回 `{"frames":N,"path":"…"}`。
 */
const SWIFT_SOURCE = `import Foundation
import ImageIO

func fail(_ message: String, _ code: Int32) -> Never {
    FileHandle.standardError.write(Data((message + "\\n").utf8))
    exit(code)
}

let arguments = CommandLine.arguments
guard arguments.count >= 5 else { fail("用法: wallpaper-preview <heic> <outBase> <maxSide> <loopSeconds>", 2) }
let sourcePath = arguments[1]
let outBase = arguments[2]
let maxSide = Int(arguments[3]) ?? 1200
let loopSeconds = Double(arguments[4]) ?? 8
guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: sourcePath) as CFURL, nil) else {
    fail("打不开这张图：\\(sourcePath)", 3)
}
let frames = CGImageSourceGetCount(source)
let animated = frames > 1
let delay = max(1.0, loopSeconds / Double(max(frames, 1)))
let outPath = outBase + (animated ? ".gif" : ".jpg")
let type = animated ? "com.compuserve.gif" : "public.jpeg"
guard let destination = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL, type as CFString, frames, nil) else {
    fail("写不了预览图：\\(outPath)", 4)
}
if animated {
    let gifProperties: [String: Any] = [
        kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFLoopCount as String: 0],
    ]
    CGImageDestinationSetProperties(destination, gifProperties as CFDictionary)
}
for index in 0..<frames {
    let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceThumbnailMaxPixelSize: maxSide,
    ]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, index, options as CFDictionary) else {
        fail("第 \\(index) 帧解不出来", 5)
    }
    if animated {
        let frameProperties: [String: Any] = [
            kCGImagePropertyGIFDictionary as String: [kCGImagePropertyGIFDelayTime as String: delay],
        ]
        CGImageDestinationAddImage(destination, image, frameProperties as CFDictionary)
    } else {
        let frameProperties: [String: Any] = [kCGImageDestinationLossyCompressionQuality as String: 0.85]
        CGImageDestinationAddImage(destination, image, frameProperties as CFDictionary)
    }
}
guard CGImageDestinationFinalize(destination) else { fail("预览图没能落地：\\(outPath)", 6) }
print("{\\"frames\\":\\(frames),\\"path\\":\\"\\(outPath)\\"}")
`;

/** 编译任务只跑一次；失败就清掉，下一张预览再试（和换墙纸的助手同一套处理） */
let buildTask: Promise<string | null> | null = null;

/** 多帧循环一轮的每帧时长（秒）：帧越多每帧越短，整体还是 `LOOP_SECONDS` */
export const previewFrameDelay = (frames: number): number =>
  Math.max(1, LOOP_SECONDS / Math.max(frames, 1));

/** 预览缓存键：源图路径 + 体积 + 修改时间 + 长边，任一变化就换新文件 */
export const previewCacheKey = (
  sourcePath: string,
  size: number,
  updatedMs: number,
): string =>
  createHash('sha1')
    .update(`${sourcePath}:${size}:${Math.round(updatedMs)}:${PREVIEW_MAX_SIDE}`)
    .digest('hex')
    .slice(0, 16);

const buildBinary = async (): Promise<string | null> => {
  await mkdir(CACHE_DIR, { recursive: true });

  try {
    const source = await stat(SOURCE_PATH);
    const binary = await stat(BINARY_PATH).catch(() => null);

    if (binary !== null && binary.mtimeMs >= source.mtimeMs) {
      return BINARY_PATH;
    }
  } catch {
    /* 源码没落盘就重写一份 */
  }

  await writeFile(SOURCE_PATH, SWIFT_SOURCE, 'utf8');

  try {
    await execFileAsync(
      'swiftc',
      ['-O', SOURCE_PATH, '-o', BINARY_PATH],
      { timeout: CONVERT_TIMEOUT_MS },
    );

    return BINARY_PATH;
  } catch {
    return null;
  }
};

/** 启动预热：别等第一次点开预览才现编译 */
export const warmWallpaperPreviewHelper = (): void => {
  buildTask ??= buildBinary();
  void buildTask.catch(() => null);
};

/** 找缓存里已经转好的预览：`.gif`（多帧）优先，其次 `.jpg`（单帧） */
const cachedPreview = async (base: string): Promise<ImageFile | null> => {
  for (const [suffix, mime] of [
    ['.gif', 'image/gif'],
    ['.jpg', 'image/jpeg'],
  ] as const) {
    const candidate = `${base}${suffix}`;

    try {
      const info = await stat(candidate);

      if (info.size > 0) {
        return { mime, path: candidate, size: info.size, updatedMs: info.mtimeMs };
      }
    } catch {
      /* 没这一档就试下一档 */
    }
  }

  return null;
};

/**
 * 把一张 HEIC 转成浏览器能显示的预览媒体（单帧 JPEG / 多帧循环 GIF），按需缓存。
 * 转不出来返回 null：调用方退回原路径，让 `browserImageFile` 按老规矩给一张糊图。
 */
const convertPreview = async (sourcePath: string): Promise<ImageFile | null> => {
  let info;

  try {
    info = await stat(sourcePath);
  } catch {
    return null;
  }

  const base = path.join(PREVIEW_DIR, previewCacheKey(sourcePath, info.size, info.mtimeMs));
  const cached = await cachedPreview(base);

  if (cached !== null) {
    return cached;
  }

  warmWallpaperPreviewHelper();

  const binary = await (buildTask ?? buildBinary());

  if (binary === null) {
    return null;
  }

  await mkdir(PREVIEW_DIR, { recursive: true });

  try {
    await execFileAsync(
      binary,
      [sourcePath, base, String(PREVIEW_MAX_SIDE), String(LOOP_SECONDS)],
      { timeout: CONVERT_TIMEOUT_MS },
    );
  } catch {
    return null;
  }

  await pruneCache(PREVIEW_DIR, MAX_CACHE_BYTES).catch(() => undefined);

  return cachedPreview(base);
};

/**
 * 墙纸预览要返回的那一份媒体：不是描述文件返回 null（普通图片照常走 `browserImageFile`）。
 *
 * 全尺寸素材不在本机时先下（清单里查不到就退回 214×130 预览图），下完再按帧数转 JPEG / GIF。
 */
export const wallpaperPreviewFile = async (
  input: string,
): Promise<ImageFile | null> => {
  const trimmed = input.trim();

  if (!trimmed) {
    return null;
  }

  const wallpaper = await readSystemWallpaper(path.resolve(trimmed));

  if (wallpaper === null) {
    return null;
  }

  /** 没全尺寸素材：先按清单下一份，让预览也清晰；清单查不到就退回预览图 */
  let sourcePath = wallpaper.fullImagePath;

  if (sourcePath === null) {
    sourcePath = await downloadWallpaperAsset(wallpaper.assetId).catch(
      () => wallpaper.previewPath,
    );
  }

  return convertPreview(sourcePath);
};
