/**
 * 相册插件：把指定目录下的图片与视频清单交给相册页。
 *
 * - `GET /api/album?dir=<绝对路径>`：递归扫描该目录（缺省 `~/Pictures`），
 *   返回 `{ dir, name, items, truncated }`；条目只给摘要（路径 / 类型 / 体积 / 拍摄时间）。
 *
 * 只读、只在开发服务器中间件里存在；媒体字节仍走文件页已有的
 * `/api/files/thumb`、`/api/files/image`、`/api/files/content`，本插件不重复实现取流。
 */

import type { ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

import { listAlbum } from './album-store.js';
import { statusForReadError } from './files-store.js';

/** 统一的 JSON 错误响应 */
const sendJsonError = (res: ServerResponse, status: number, message: string): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ message }));
};

/** 相册取数插件：只响应 GET / HEAD，错误按读盘错误归类成状态码 */
export const album = (): Plugin => ({
  name: 'album',
  configureServer(server) {
    server.middlewares.use('/api/album', async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJsonError(res, 405, '不支持的请求方法');

        return;
      }

      const dir =
        new URL(req.url ?? '/', 'http://localhost').searchParams.get('dir') ?? '';

      try {
        const listing = await listAlbum(dir);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        // 目录随时会被增删改：不让浏览器缓存这份清单，刷新按钮才拿得到最新结果
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(listing));
      } catch (error) {
        sendJsonError(
          res,
          statusForReadError(error),
          error instanceof Error ? error.message : '读取相册失败',
        );
      }
    });
  },
});
