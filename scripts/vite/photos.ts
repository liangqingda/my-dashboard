/**
 * 相册插件：把「照片」App 图库里的图片与视频清单交给相册页。
 *
 * - `GET /api/photos`：读一次图库（`~/Pictures/*.photoslibrary`），资产清单问「照片」App 要，
 *   原片与派生图按 UUID 对上，返回 `{ library, items, truncated }`；条目只给摘要
 *   （资产 id / 路径 / 类型 / 体积 / 时间 / 是否已下载原片）。
 * - `POST /api/photos/export`（`{ id }`）：让「照片」App 把一条云端资产的原片拉到本机，
 *   返回 `{ path }`；页面拿到路径后再播放 / 预览，过程由调用方给 loading。
 * - 权限不足回 403 + `code: "photos-permission"`，并带上拉起 dev server 的应用名（`app`），
 *   页面据此给完全磁盘访问权限的授权指引（要勾谁由进程链决定，不写死）。
 *
 * 只在开发服务器中间件里存在；媒体字节仍走文件页已有的
 * `/api/files/thumb`、`/api/files/image`、`/api/files/content`，本插件不重复实现取流。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

import { statusForReadError } from './files-store.js';
import { fetchPhotoAsset, PhotosExportError } from './photos-export.js';
import {
  PhotosLibraryDeniedError,
  PhotosLibraryMissingError,
} from './photos-library-files.js';
import { listPhotosLibrary } from './photos-library.js';
import { serverAppName } from './server-app.js';

/** 权限不足的机器可读标记：页面靠它切到授权引导 */
const PERMISSION_CODE = 'photos-permission';

/** 导出请求体上限：只有一个资产 id */
const EXPORT_BODY_LIMIT = 1024;

/** 统一的 JSON 响应 */
const sendJson = (
  res: ServerResponse,
  status: number,
  body: Record<string, unknown>,
): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
};

/** 只允许本页页面发起本机操作，拦住跨站请求 */
const sameOrigin = (req: IncomingMessage): boolean =>
  req.headers.origin === `http://${req.headers.host}`;

/** 读 POST JSON body；空 body / 非法 JSON / 超长都按空对象处理 */
const readJsonBody = (
  req: IncomingMessage,
  limit: number,
): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    let raw = '';
    let aborted = false;

    req.on('data', (chunk) => {
      raw += chunk;

      if (raw.length > limit) {
        aborted = true;
        req.destroy();
      }
    });
    req.on('end', () => {
      if (aborted) {
        resolve({});

        return;
      }

      try {
        const parsed: unknown = raw ? JSON.parse(raw) : {};

        resolve(
          parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {},
        );
      } catch {
        resolve({});
      }
    });
  });

/** 列清单：权限不足单独回 403，其余按读盘错误分类 */
const listRoute = async (
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { message: '不支持的请求方法' });

    return;
  }

  try {
    const listing = await listPhotosLibrary();

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    // 图库随时会增删：不让浏览器缓存这份清单，刷新才拿得到最新结果
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(listing));
  } catch (error) {
    if (error instanceof PhotosLibraryDeniedError) {
      sendJson(res, 403, {
        app: await serverAppName(),
        code: PERMISSION_CODE,
        message: error.message,
      });

      return;
    }

    if (error instanceof PhotosLibraryMissingError) {
      sendJson(res, 404, { message: error.message });

      return;
    }

    sendJson(res, statusForReadError(error), {
      message: error instanceof Error ? error.message : '读取照片图库失败',
    });
  }
};

/** 拉一条云端资产的原片：拿到本机路径后由页面去播 / 去看 */
const exportRoute = async (
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> => {
  if (req.method !== 'POST') {
    sendJson(res, 405, { message: '不支持的请求方法' });

    return;
  }

  if (!sameOrigin(req)) {
    sendJson(res, 403, { message: '只接受本页面发起的请求' });

    return;
  }

  const body = await readJsonBody(req, EXPORT_BODY_LIMIT);
  const id = typeof body.id === 'string' ? body.id : '';

  try {
    const filePath = await fetchPhotoAsset(id);

    sendJson(res, 200, { path: filePath });
  } catch (error) {
    if (error instanceof PhotosExportError) {
      sendJson(res, 422, { message: error.message });

      return;
    }

    sendJson(res, 500, {
      message: error instanceof Error ? error.message : '从 iCloud 拉取原片失败',
    });
  }
};

/** 相册插件：清单走 GET，导出走 POST，错误按读盘 / 权限 / 导出分类 */
export const photos = (): Plugin => ({
  name: 'photos',
  configureServer(server) {
    server.middlewares.use('/api/photos', async (req, res) => {
      const url = (req.url ?? '').split('?')[0];

      if (url === '/export') {
        await exportRoute(req, res);

        return;
      }

      await listRoute(req, res);
    });
  },
});
