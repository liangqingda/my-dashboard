/**
 * 相册插件：把「照片」App 图库里的图片与视频清单交给相册页。
 *
 * - `GET /api/photos`：读一次图库（`~/Pictures/*.photoslibrary`），资产清单问「照片」App 要，
 *   原片与派生图按 UUID 对上，返回 `{ library, items, truncated }`；条目只给摘要
 *   （路径 / 类型 / 体积 / 时间 / 是否已下载原片）。
 * - 权限不足回 403 + `code: "photos-permission"`，并带上拉起 dev server 的应用名（`app`），
 *   页面据此给完全磁盘访问权限的授权指引（要勾谁由进程链决定，不写死）。
 *
 * 只读、只在开发服务器中间件里存在；媒体字节仍走文件页已有的
 * `/api/files/thumb`、`/api/files/image`、`/api/files/content`，本插件不重复实现取流。
 */

import type { ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

import { statusForReadError } from './files-store.js';
import {
  PhotosLibraryDeniedError,
  PhotosLibraryMissingError,
} from './photos-library-files.js';
import { listPhotosLibrary } from './photos-library.js';
import { serverAppName } from './server-app.js';

/** 权限不足的机器可读标记：页面靠它切到授权引导 */
const PERMISSION_CODE = 'photos-permission';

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

/** 相册取数插件：只响应 GET / HEAD，错误按读盘 / 权限分类 */
export const photos = (): Plugin => ({
  name: 'photos',
  configureServer(server) {
    server.middlewares.use('/api/photos', async (req, res) => {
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
    });
  },
});
