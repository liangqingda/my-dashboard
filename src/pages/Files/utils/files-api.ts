/**
 * 文件浏览页的数据访问层。
 * 开发态走 Vite 插件的 `/api/files`（实时扫描本机目录）；静态构建不带这个中间件，
 * 页面直接回落提示态，不假设某个目录在产物里有快照。
 *
 * 列表只给摘要（名称 / 路径 / 大小 / 修改时间），文件内容与预览是单独任务，这里不下发文件。
 * 响应归一化是纯函数，住在 `normalize.ts`，这里只管请求与错误文案。
 */

import type {
  ImageCropRequest,
  ImageCropResult,
} from '@/components/modals/ImagePreviewModal/types';
import { ensureLocalCapable, isLocalCapable } from '@/utils/app-mode';
import { fetchJson, fetchResponse } from '@/utils/http';

import type {
  AppResidueReport,
  AppUninstallResult,
  DirListing,
  EjectVolumeResult,
  FolderEntry,
} from '../types';

import {
  normalizeAppResidueResponse,
  normalizeAppUninstallResponse,
} from './normalize-app';
import { normalizeCropResponse } from './normalize-crop';
import {
  normalizeCaptureResponse,
  normalizeEjectPayload,
  normalizeEntryResponse,
  normalizeListingResponse,
  normalizeRenamedEntry,
} from './normalize';

const LIST_ENDPOINT = '/api/files';
const NEW_FOLDER_ENDPOINT = '/api/files/new-folder';
const RENAME_ENDPOINT = '/api/files/rename';
const MOVE_ENDPOINT = '/api/files/move';
const DELETE_ENDPOINT = '/api/files/delete';
const CAPTURE_ENDPOINT = '/api/files/capture';
const CROP_ENDPOINT = '/api/files/crop';
const APP_ICON_ENDPOINT = '/api/files/app-icon';
const APP_RESIDUE_ENDPOINT = '/api/files/app-residue';
const OPEN_APP_ENDPOINT = '/api/files/open-app';
const UNINSTALL_APP_ENDPOINT = '/api/files/uninstall-app';
const EJECT_ENDPOINT = '/api/files/eject';
const WALLPAPER_ENDPOINT = '/api/files/wallpaper';

/** 纯静态托管没有这些接口：写盘前先挡掉，别等到 404 才说 */
const assertWritable = (): void => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，不能操作本地目录');
  }
};

/** 目录写请求的选项：回包形状由调用方的 `parse` 认，认不出就给固定文案 */
type FolderWriteOptions<T> = {
  body: Record<string, unknown>;
  payloadLabel: string;
  parse: (payload: unknown) => T | null;
  signal?: AbortSignal;
};

/** 目录写请求：校验回包形状，返回页面直接消费的形状 */
const postFolder = async <T>(
  endpoint: string,
  write: FolderWriteOptions<T>,
): Promise<T> => {
  assertWritable();

  return fetchJson<T>(endpoint, {
    body: write.body,
    failureMessage: '操作失败',
    method: 'POST',
    parse: write.parse,
    payloadLabel: write.payloadLabel,
    signal: write.signal,
  });
};

/** 只关心成没成的目录写请求：回包内容不校验 */
const postFolderCommand = async (
  endpoint: string,
  body: Record<string, unknown>,
): Promise<void> => {
  assertWritable();
  await fetchResponse(endpoint, { body, failureMessage: '操作失败', method: 'POST' });
};

/**
 * 读取指定目录的子文件夹与文件列表；`dir` 为 null 时回落主目录。
 * 每次调用都重新读盘，目录变化后刷新即可看到最新内容。
 */
export const fetchFileDir = async (
  dir: string | null,
  signal?: AbortSignal,
): Promise<DirListing> => {
  if (!(await ensureLocalCapable())) {
    throw new Error('当前宿主没有本机接口，读不到本地目录');
  }

  const query = dir ? `?dir=${encodeURIComponent(dir)}` : '';

  return fetchJson<DirListing>(`${LIST_ENDPOINT}${query}`, {
    failureMessage: '读取目录失败',
    parse: normalizeListingResponse,
    payloadLabel: '目录数据',
    signal,
  });
};

/** 在当前目录下新建文件夹；返回新建条目，默认名重名由后端追加序号 */
export const createFolder = (
  dir: string,
  signal?: AbortSignal,
): Promise<FolderEntry> =>
  postFolder(NEW_FOLDER_ENDPOINT, {
    body: { dir },
    parse: normalizeEntryResponse,
    payloadLabel: '目录数据',
    signal,
  });

/** 重命名一条条目；返回重命名后的路径与名字。同名冲突由后端拒绝 */
export const renameEntry = (
  pathValue: string,
  name: string,
): Promise<{ name: string; path: string }> =>
  postFolder(RENAME_ENDPOINT, {
    body: { name, path: pathValue },
    parse: normalizeRenamedEntry,
    payloadLabel: '目录数据',
  });

/** 把一条条目移入目标文件夹；同名冲突 / 移入自身后代由后端拒绝 */
export const moveEntry = (source: string, targetDir: string): Promise<void> =>
  postFolderCommand(MOVE_ENDPOINT, { source, targetDir });

/**
 * 推出当前目录所在的外接盘：中间件先释放本站打开的读流再安全卸载；
 * 被别的程序占着时回占用清单，带 `killPids` 再调一次表示「这些进程用户同意结束」。
 * 成功与否都按结果类型返回，只有真正的请求失败（非 2xx）才抛错。
 */
export const ejectVolume = (
  dir: string,
  killPids: readonly number[] = [],
): Promise<EjectVolumeResult> =>
  postFolder(EJECT_ENDPOINT, {
    body: { dir, killPids },
    parse: normalizeEjectPayload,
    payloadLabel: '推出回执',
  });

/** 删除一条条目；文件夹连同内部内容递归删除，不可恢复 */
export const deleteEntry = (pathValue: string): Promise<void> =>
  postFolderCommand(DELETE_ENDPOINT, { path: pathValue });

/**
 * 把一帧 PNG 截图写进 `dir`（缺省桌面），返回文件名与落盘绝对路径。
 * 绝对路径用于把这张截图直接收进程序坞：坞条目只存路径，名称与取图地址由路径推导。
 */
export const captureVideoFrame = (
  dataUrl: string,
  dir: string,
): Promise<{ name: string; path: string }> =>
  postFolder(CAPTURE_ENDPOINT, {
    body: dir.length > 0 ? { dataUrl, dir } : { dataUrl },
    parse: normalizeCaptureResponse,
    payloadLabel: '截图回执',
  });

/** 保存一张图片的裁剪结果（`replace` 覆盖源文件 / `copy` 另存到「- 裁剪」目录），返回落盘位置与文件名 */
export const cropImage = (request: ImageCropRequest): Promise<ImageCropResult> =>
  postFolder(CROP_ENDPOINT, {
    body: request,
    parse: normalizeCropResponse,
    payloadLabel: '裁剪回执',
  });

/**
 * 把一张本机图片设为桌面墙纸：中间件校验图片后交给 System Events 铺满所有桌面。
 * 失败抛错（如系统没给自动化授权），由调用方弹提示。
 */
export const setDesktopWallpaper = (pathValue: string): Promise<void> =>
  postFolderCommand(WALLPAPER_ENDPOINT, { path: pathValue });

/**
 * 应用图标的地址：中间件按需把 `.app` 里的 `.icns` 转成 PNG；
 * 取不到时接口回 204，瓦片自己回落通用图标，不把地址当文件路径用。
 */
export const appIconUrl = (pathValue: string): string =>
  `${APP_ICON_ENDPOINT}?path=${encodeURIComponent(pathValue)}`;

/**
 * 读取卸载前的残留清单：应用本体摘要 + 将一并删除的用户 / 系统级残留。
 * 只用于确认弹窗展示，真正的删除目标由中间件重新算，前端不回传路径。
 */
export const fetchAppResidues = async (
  pathValue: string,
  signal?: AbortSignal,
): Promise<AppResidueReport> => {
  if (!(await ensureLocalCapable())) {
    throw new Error('当前宿主没有本机接口，读不到本地目录');
  }

  return fetchJson<AppResidueReport>(
    `${APP_RESIDUE_ENDPOINT}?path=${encodeURIComponent(pathValue)}`,
    {
      failureMessage: '读取应用残留失败',
      parse: normalizeAppResidueResponse,
      payloadLabel: '应用残留数据',
      signal,
    },
  );
};

/**
 * 打开一个应用包：中间件校验 `.app` 后交给系统 `open`，等价于在 Finder 里双击。
 * 只负责发起，成功与否由启动的窗口体现；失败抛错由调用方弹提示。
 */
export const openApp = (pathValue: string): Promise<void> =>
  postFolderCommand(OPEN_APP_ENDPOINT, { path: pathValue });

/**
 * 卸载一个应用包：中间件删整包并清理残留，权限不足时会弹一次 macOS 授权窗。
 * 返回逐项结果，由调用方决定提示「已卸载」还是「部分残留未删掉」。
 */
export const uninstallApp = (pathValue: string): Promise<AppUninstallResult> =>
  postFolder(UNINSTALL_APP_ENDPOINT, {
    body: { path: pathValue },
    parse: normalizeAppUninstallResponse,
    payloadLabel: '卸载回执',
  });
