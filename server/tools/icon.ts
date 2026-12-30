/**
 * 工具条目的图标：把注册表里写死的 PNG 整份读出来回给页面。
 *
 * 图标是自己 App 的成品（如 documents-app 的 1024 底图），不随仓库构建产物走：
 * 路径写在注册表里，页面按 `GET /api/tools/:id/icon` 取，App 换了图标这里跟着变。
 * 带 `ETag` 与 `Last-Modified`：文件没改就只回 304，不重传这百来 KB。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';

/** 读到的一份图标：字节数不大，整份留在内存里回给页面用 */
type ToolIcon = {
  body: Buffer;
  /** 弱 ETag：体积 + 修改时间，文件一改就变 */
  etag: string;
  /** 修改时间（epoch 毫秒），`Last-Modified` 用 */
  modifiedAt: number;
};

/**
 * 读一条命令的图标文件：读不到（文件被删、路径写错）返回 `null`，由路由层回 404。
 * 图标固定是 PNG——注册表里的图标都由 App 的 asset 目录直接给。
 */
export const readToolIcon = async (iconPath: string): Promise<ToolIcon | null> => {
  try {
    const info = await stat(iconPath);
    const body = await readFile(iconPath);

    return { body, etag: `W/"${info.size}-${Math.round(info.mtimeMs)}"`, modifiedAt: info.mtimeMs };
  } catch {
    return null;
  }
};

/** 页面带的 tag 是否就是这一份：命中就回 304，字节不用重传 */
const isUnchanged = (req: IncomingMessage, etag: string): boolean => {
  const ifNoneMatch = req.headers['if-none-match'];

  if (ifNoneMatch === undefined) {
    return false;
  }

  return ifNoneMatch
    .split(',')
    .map((value) => value.trim())
    .some((value) => value === '*' || value === etag);
};

/** 回一份图标：`no-cache` 是「可以存、但每次先问一句」，配合 ETag 命中只走 304 */
export const sendToolIcon = (req: IncomingMessage, res: ServerResponse, icon: ToolIcon): void => {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('ETag', icon.etag);
  res.setHeader('Last-Modified', new Date(icon.modifiedAt).toUTCString());

  if (isUnchanged(req, icon.etag)) {
    res.statusCode = 304;
    res.end();

    return;
  }

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Length', String(icon.body.byteLength));
  res.end(icon.body);
};
