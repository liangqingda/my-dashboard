/**
 * 相册页的类型：条目与后端扫描接口同形，分组与设置是页面自己的概念。
 */

/** 媒体类型：图片 / 视频 */
export type AlbumMediaKind = 'image' | 'video';

/** 相册里的一条媒体（与 `/api/photos` 的条目一致） */
export type AlbumItem = {
  /** 「照片」App 的资产全 id（`UUID/L0/001`）：云端视频下载原片时按它定位；回落路径下为空串 */
  id: string;
  /** 文件名（含扩展名） */
  name: string;
  /** 文件绝对路径 */
  path: string;
  /** 媒体类型 */
  kind: AlbumMediaKind;
  /** 文件体积（字节） */
  size: number;
  /** 拍摄 / 落盘时间（毫秒时间戳） */
  takenMs: number;
  /** 同一份时间的 ISO 文本 */
  takenAt: string;
  /** 最后修改时间（毫秒时间戳） */
  updatedMs: number;
  /** 原片是否已下载到本机；false 时 `path` 是 iCloud 云端资产的低清派生图 */
  local: boolean;
};

/** 一次图库扫描的结果 */
export type AlbumListing = {
  /** 图库包绝对路径 */
  library: string;
  /** 媒体条目，新的在前 */
  items: AlbumItem[];
  /** 是否撞到扫描预算上限 */
  truncated: boolean;
};

/** 分组展示方式：平铺 / 按类型 / 按年 / 按月 */
export type AlbumGroupMode = 'none' | 'type' | 'year' | 'month';

/** 一个分组段 */
export type AlbumGroup = {
  /** 分组键（`all` / `image` / `2026` / `2026-11`），也用于折叠状态 */
  key: string;
  /** 分组标题 */
  label: string;
  /** 这一段的媒体 */
  items: AlbumItem[];
};

/** 页面设置的读写结果 */
export type UseAlbumSettingsResult = {
  /** 分组展示方式 */
  groupMode: AlbumGroupMode;
  /** 网格瓦片宽度（只会是档位值） */
  tileWidth: number;
  /** 悬浮玻璃透明度（0–100） */
  veilOpacity: number;
  /** 图片预览是否默认整屏 */
  imageFullscreen: boolean;
  /** 视频预览是否默认整屏 */
  videoFullscreen: boolean;
  /** 改分组方式 */
  setGroupMode: (mode: AlbumGroupMode) => void;
  /** 改瓦片宽度（写入前已吸档） */
  setTileWidth: (width: number) => void;
  /** 改悬浮玻璃透明度 */
  setVeilOpacity: (opacity: number) => void;
  /** 改图片预览默认整屏 */
  setImageFullscreen: (enabled: boolean) => void;
  /** 改视频预览默认整屏 */
  setVideoFullscreen: (enabled: boolean) => void;
};

/** 相册取数的返回 */
export type UseAlbumMediaResult = {
  /** 扫描结果；未取到为 null */
  listing: AlbumListing | null;
  /** 是否正在取数（首次进页面、点刷新） */
  loading: boolean;
  /** 取数失败原因 */
  error: string | null;
  /** 失败原因是「没拿到完全磁盘访问权限」：页面切到授权指引，不当成普通错误 */
  permission: boolean;
  /** 授权时要在列表里勾选的应用名（如 `Doubao`）；认不出为 null */
  permissionApp: string | null;
  /** 显示 loading 的刷新，供错误重试与页面刷新手势 */
  refresh: () => void;
  /** 不显示 loading 的静默同步 */
  reload: () => Promise<void>;
};
