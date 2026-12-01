/**
 * 相册接口的调用与归一化。
 *
 * 清单由 `GET /api/photos` 给（后端拼「照片」App 的资产清单与本地文件）；媒体字节仍走文件页已有的
 * 缩略图 / 图片 / 视频地址。云端视频的原片由 `POST /api/photos/export` 拉回本机，返回本机路径。
 *
 * 图库受系统隐私保护：权限不足时后端回 403 + `code: "photos-permission"`，
 * 这里翻成 `PhotosPermissionError`，页面据此画授权指引而不是普通错误。
 */

import type { AlbumItem, AlbumListing, AlbumMediaKind } from '../types';

/** 图库清单接口 */
const ALBUM_ENDPOINT = '/api/photos';

/** 云端资产拉回本机：请求一个资产 id，拿回本机路径 */
const EXPORT_ENDPOINT = '/api/photos/export';

/** 开发态必须实时；静态构建不读这个接口 */
const REQUEST_INIT: RequestInit = import.meta.env.DEV
  ? { cache: 'no-store' }
  : {};

/** 没拿到完全磁盘访问权限：调用方改成授权指引，不当成读取失败 */
export class PhotosPermissionError extends Error {
  /** 拉起 dev server 的应用名（如 `Doubao`）：授权列表里要勾的那个 */
  readonly app: string | null;

  constructor(message: string, app: string | null) {
    super(message);
    this.app = app;
    this.name = 'PhotosPermissionError';
  }
}

/** 取对象字段上的非空字符串，不符合给空串 */
const asString = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** 取对象字段上的有限数字，不符合给 null */
const asFiniteNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** 媒体类型只认 image / video */
const asKind = (value: unknown): AlbumMediaKind | null =>
  value === 'image' || value === 'video' ? value : null;

/** 一条媒体：路径与类型是硬要求，其余字段缺失时给安全的零值 */
const normalizeItem = (raw: unknown): AlbumItem | null => {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const name = asString(record.name);
  const path = asString(record.path);
  const kind = asKind(record.kind);
  const takenMs = asFiniteNumber(record.takenMs);

  if (name === '' || path === '' || kind === null || takenMs === null) {
    return null;
  }

  return {
    id: asString(record.id),
    kind,
    local: record.local === true,
    name,
    path,
    size: asFiniteNumber(record.size) ?? 0,
    takenAt: asString(record.takenAt) || new Date(takenMs).toISOString(),
    takenMs,
    updatedMs: asFiniteNumber(record.updatedMs) ?? takenMs,
  };
};

/** 整份清单：格式不对返回 null，调用方按错误态处理 */
const normalizeListing = (payload: unknown): AlbumListing | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const library = asString(record.library);

  if (library === '' || !Array.isArray(record.items)) {
    return null;
  }

  const items = record.items
    .map(normalizeItem)
    .filter((item): item is AlbumItem => item !== null);

  return {
    items,
    library,
    truncated: record.truncated === true,
  };
};

/** 失败响应：先看是不是权限问题，再回落通用错误文案 */
const readFailure = async (
  response: Response,
  fallback: string,
): Promise<Error> => {
  let message = fallback;
  let app: string | null = null;
  let code = '';

  /** 权限响应比通用 `{ message }` 多 `code` 与 `app`，要读完整份 body */
  try {
    const payload: unknown = await response.json();

    if (typeof payload === 'object' && payload !== null) {
      const record = payload as Record<string, unknown>;

      message = asString(record.message) || fallback;
      app = asString(record.app) || null;
      code = asString(record.code);
    }
  } catch {
    // 响应不是 JSON 时保留默认文案
  }

  return code === 'photos-permission'
    ? new PhotosPermissionError(message, app)
    : new Error(message);
};

/**
 * 读取「照片」图库里的图片与视频清单。
 *
 * @throws `PhotosPermissionError` 没拿到完全磁盘访问权限时
 * @throws 静态构建、接口失败或响应格式不符时抛出可展示原因
 */
export const fetchAlbum = async (
  signal?: AbortSignal,
): Promise<AlbumListing> => {
  if (!import.meta.env.DEV) {
    throw new Error('静态构建不支持读取本机照片图库，请在开发模式下打开');
  }

  const response = await fetch(ALBUM_ENDPOINT, { ...REQUEST_INIT, signal });

  if (!response.ok) {
    throw await readFailure(response, `读取照片图库失败（HTTP ${response.status}）`);
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    throw new Error('照片图库清单不是有效的 JSON');
  }

  const listing = normalizeListing(payload);

  if (listing === null) {
    throw new Error('照片图库清单格式不符合预期');
  }

  return listing;
};

/**
 * 把一条云端资产的原片拉到本机（云端视频播放前用）。
 *
 * @param id 「照片」App 的资产全 id（条目上的 `id`）
 * @returns 本机可播放的绝对路径
 * @throws 静态构建、资产不存在或导出失败时抛出可展示原因
 */
export const exportPhotoAsset = async (id: string): Promise<string> => {
  if (!import.meta.env.DEV) {
    throw new Error('静态构建不支持从 iCloud 拉取原片，请在开发模式下打开');
  }

  const response = await fetch(EXPORT_ENDPOINT, {
    body: JSON.stringify({ id }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  if (!response.ok) {
    throw await readFailure(
      response,
      `从 iCloud 拉取原片失败（HTTP ${response.status}）`,
    );
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    throw new Error('导出结果不是有效的 JSON');
  }

  const filePath =
    payload !== null && typeof payload === 'object'
      ? asString((payload as Record<string, unknown>).path)
      : '';

  if (filePath === '') {
    throw new Error('导出结果里没有本机路径');
  }

  return filePath;
};
