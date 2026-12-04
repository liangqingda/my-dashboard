/**
 * `/assets/` 的托管口径：缺失回 404、命中打长缓存、过期产物定期清掉。
 *
 * 为什么不能交给 SPA 回落：`vite preview` 对任何找不到的路径都回 `index.html`，
 * 于是「旧标签页请求已经删掉的 chunk」拿到的是 `200 + text/html`——浏览器按模块 MIME
 * 加载失败，报错还指向 HTML，排查时完全看不出是产物缺了文件。
 *
 * 为什么保留旧产物：构建按内容重算文件名、整体换一遍 `index.html`，旧文件一删，
 * 已经打开的标签页就没法再切页。所以 `vite.config.ts` 里 `build.emptyOutDir = false`，
 * 由这里按时间清理：留够「一版页面被打开后可能活多久」的窗口，超过就删。
 */

import { createReadStream, existsSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

import type { Plugin, PreviewServer, ResolvedConfig } from 'vite';

/** connect 的 `next`：把请求交给后面的中间件（静态托管、SPA 回落）；这里只用无参形态 */
type NextFunction = () => void;

/** 只接管带内容哈希的构建产物目录 */
export const ASSETS_PREFIX = '/assets/';

/** 产物目录名：与 Vite 的输出约定一致，挪目录要同时改 `resolveAssetFilePath` */
const ASSETS_DIR = 'assets';

/** 带 hash 的文件内容不会变，可以直接让浏览器一年内不再回源 */
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

/** 旧产物的保留窗口：撑住「页面开着不关」的那一两天，再久就让兜底页去重载 */
export const RETAIN_MS = 3 * 24 * 60 * 60 * 1000;

/** 产物扩展名 → Content-Type；不在表里的一律按二进制给 */
const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** 按扩展名给 Content-Type */
export const resolveAssetContentType = (filePath: string): string =>
  CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';

/** 这个产物是否已经超出保留窗口 */
export const isExpiredAsset = (mtimeMs: number, nowMs: number): boolean =>
  nowMs - mtimeMs > RETAIN_MS;

/** 请求的是不是 `/assets/` 下的产物 */
export const isAssetRequest = (url: string): boolean => url.startsWith(ASSETS_PREFIX);

/**
 * 把请求路径落成 `dist/assets/` 下的真实文件。
 *
 * 越界（`../`、编码过的分隔符）与解码失败一律回 `null`，由调用方按 404 处理——
 * 这种情况下继续 `next()` 会落到 SPA 回落，又变成「拿 index.html 当 js」。
 *
 * @param distDir 构建输出目录的绝对路径
 * @param url 请求的原始 url（含查询串）
 * @returns 绝对路径；不在产物目录内时为 null
 */
export const resolveAssetFilePath = (distDir: string, url: string): string | null => {
  const [withoutQuery = ''] = url.split('?');
  const [rawPathname = ''] = withoutQuery.split('#');

  let pathname: string;

  try {
    pathname = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }

  const assetsDir = path.join(distDir, ASSETS_DIR);
  const filePath = path.join(distDir, pathname);

  return filePath.startsWith(`${assetsDir}${path.sep}`) ? filePath : null;
};

/** 统一的 404：纯文本，别让浏览器把它当模块或页面 */
const sendNotFound = (
  req: IncomingMessage,
  res: ServerResponse,
  message: string,
): void => {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  // HEAD 只回头，不回体
  res.end(req.method === 'HEAD' ? undefined : message);
};

/**
 * 自己把产物发出去：先 404 判决、再打长缓存，最后才流式写回。
 *
 * 不走 `next()` 让静态中间件代发，是因为它给所有文件都写 `no-cache`
 * （`sirv` 的 dev 模式），带 hash 的资源等于每次回源验证一遍。
 */
const serveAsset = (
  distDir: string,
  req: IncomingMessage,
  res: ServerResponse,
  next: NextFunction,
): void => {
  const url = req.url ?? '';

  if (!isAssetRequest(url)) {
    next();

    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end();

    return;
  }

  const filePath = resolveAssetFilePath(distDir, url);

  if (filePath === null) {
    sendNotFound(req, res, '构建产物里没有这个文件');

    return;
  }

  let size = 0;

  try {
    const stat = statSync(filePath);

    if (!stat.isFile()) {
      sendNotFound(req, res, '构建产物里没有这个文件');

      return;
    }

    size = stat.size;
  } catch {
    sendNotFound(req, res, '构建产物里没有这个文件');

    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', resolveAssetContentType(filePath));
  res.setHeader('Content-Length', size);
  res.setHeader('Cache-Control', IMMUTABLE_CACHE);

  if (req.method === 'HEAD') {
    res.end();

    return;
  }

  createReadStream(filePath)
    .on('error', () => res.destroy())
    .pipe(res);
};

/**
 * 删掉超出保留窗口的产物，返回被删掉的文件名。
 *
 * 只碰 `dist/assets/`，且只按修改时间判：本次构建写出的文件 mtime 就是现在，
 * 不会被自己删掉。
 *
 * @param distDir 构建输出目录的绝对路径
 * @param nowMs 当前时间戳，测试里注入固定值
 */
export const pruneExpiredAssets = (distDir: string, nowMs: number): string[] => {
  const assetsDir = path.join(distDir, ASSETS_DIR);

  if (!existsSync(assetsDir)) {
    return [];
  }

  const removed: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }

      if (!isExpiredAsset(statSync(fullPath).mtimeMs, nowMs)) {
        continue;
      }

      unlinkSync(fullPath);
      removed.push(entry.name);
    }
  };

  walk(assetsDir);

  return removed;
};

/**
 * 产物托管插件。
 *
 * 只在 preview 挂中间件（dev 的 `/assets/` 不是构建产物）；清理挂在 `closeBundle`，
 * 每次构建结束顺手做一次，不另起定时任务。
 */
export const assets = (): Plugin => {
  let distDir = '';
  let logger: ResolvedConfig['logger'] | null = null;

  return {
    name: 'app-assets',
    configResolved(config) {
      distDir = path.resolve(config.root, config.build.outDir);
      logger = config.logger;
    },
    closeBundle() {
      if (!distDir) {
        return;
      }

      let removed: string[] = [];

      try {
        removed = pruneExpiredAssets(distDir, Date.now());
      } catch (error) {
        logger?.warn(
          `[assets] 清理过期产物失败：${error instanceof Error ? error.message : String(error)}`,
        );
      }

      if (removed.length > 0) {
        logger?.info(`[assets] 清理过期产物 ${removed.length} 个`);
      }
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use((req, res, next) => {
        serveAsset(distDir, req, res, next);
      });
    },
  };
};