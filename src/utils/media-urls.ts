/**
 * 本机媒体的取用地址：缩略图、播放器图标、图片预览、视频流都从这里拼。
 * 文件页、相册页、程序坞与桌面背景共用同一套编码口径——路径里的 `#`、`?` 不改写就会截断查询串。
 *
 * 都是 URL 拼接，取不到由 `<img>` 的加载失败回落分类图标 / 空白，不在前端兜底。
 */

/**
 * 缩略图：图片缩放后的 JPEG、视频 QuickLook 抽的一帧，服务端按路径 + 档位缓存。
 *
 * `size` 按瓦片宽度 × 设备像素比取（`@/utils/thumb-size` 的 `thumbSizeFor`）；不传就按 512 档，
 * 给预览弹窗 poster、程序坞快照这类大图用。不传任意数值——服务端只认那四档。
 */
export const fileThumbUrl = (path: string, size?: number): string => {
  const query = `/api/files/thumb?path=${encodeURIComponent(path)}`;

  return size === undefined ? query : `${query}&size=${size}`;
};

/** 播放器图标：没选应用（`undefined`）或空串时后端回落默认播放器（IINA） */
export const videoAppIconUrl = (app?: string): string =>
  `/api/files/app-icon?app=${encodeURIComponent(app ?? '')}`;

/**
 * 视频的播放地址：中间件按 Range 返回字节，浏览器可以直接把它塞进 `<video src>`。
 */
export const videoContentUrl = (pathValue: string): string =>
  `/api/files/content?path=${encodeURIComponent(pathValue)}`;

/**
 * 图片的预览地址：中间件整份返回图片字节，浏览器可以直接把它塞进 `<img src>`。
 * 与视频地址同一套编码口径——路径里的 `#`、`?` 不改写就会截断查询串。
 */
export const imageContentUrl = (pathValue: string): string =>
  `/api/files/image?path=${encodeURIComponent(pathValue)}`;
