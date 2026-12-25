/**
 * 文件浏览页插件：把本机指定目录下的文件夹、应用与文件暴露给前端。
 *
 * - `GET /api/files`：列用户主目录；
 * - `GET /api/files?dir=<绝对路径>`：列指定目录（含子文件夹直属条目数、应用包摘要、文件大小与修改时间，
 *   以及启动卷 / 外接卷的剩余可用空间 `space` 与本机内存 / 压缩页 / 交换空间 `memory`）；
 * - `GET /api/files/content?path=<绝对路径>`：按 HTTP Range 流式读一个视频文件（仅本机宿主）；
 * - `GET /api/files/image?path=<绝对路径>`：整份返回一张图片（仅本机宿主，给图片预览用；
 *   浏览器解不了的 HEIC / HEIF / TIFF 先转一份 JPEG）；
 * - `GET /api/files/thumb?path=<绝对路径>&size=<128|256|384|512>`：图片缩略图 / 视频抽帧缩略图
 *   （带缓存，给网格用；`size` 按瓦片宽度 × 设备像素比取档，缺省 512）；
 * - `GET /api/files/app-icon?path=<.app 路径>`：把应用包里的 `.icns` 转成 PNG 返回（带缓存）；
 *   也可用 `?app=<应用名>` 按播放器名取图标（网格在「外部应用」模式下就是这么用的）；
 * - `GET /api/files/app-residue?path=<.app 路径>`：列卸载会一并删掉的残留（应用数据 / 缓存 / 偏好设置等）；
 * - `POST /api/files/pick-dir`：调起 macOS 系统目录选择框，body `{ dir }` 作为默认定位目录，返回选中目录的绝对路径（取消返回 cancelled）；
 * - `POST /api/files/new-folder`：在 body `{ dir }` 目录下新建文件夹，返回新条目；
 * - `POST /api/files/rename`：body `{ path, name }` 重命名一条条目；
 * - `POST /api/files/move`：body `{ source, targetDir }` 把一条条目移入目标目录；
 * - `POST /api/files/delete`：body `{ path }` 删除一条条目，文件夹连同内部内容递归删除；
 * - `POST /api/files/open-app`：body `{ path }` 打开一个应用包（交给系统 `open`）；
 * - `POST /api/files/uninstall-app`：body `{ path }` 卸载应用包并清理残留，权限不足时弹一次授权窗补删；
 * - `POST /api/files/eject`：body `{ dir }` 推出当前目录所在的外接盘（`diskutil eject`），返回挂载点；
 * - `POST /api/files/capture`：body `{ dataUrl, dir? }` 把一帧 PNG 截图写进 `dir`（缺省用户桌面），返回文件名与绝对路径；
 * - `POST /api/files/crop`：body `{ path, dataUrl, mode, dir? }` 保存一张图片的裁剪结果：
 *   `replace` 原子替换源文件，`copy` 另存到 `dir`（缺省源文件同级）下的 `<文件名> - 裁剪/`
 *   （`<文件名> - N.<扩展名>` 递增），返回落盘路径；
 * - `POST /api/files/wallpaper`：body `{ path }` 把一张本机图片设为桌面墙纸（所有屏幕与空间）；
 * - `GET /api/files/video-apps`：列出能播放视频的本机应用（`open -a` 用应用名），供设置里选外部播放器；
 * - `POST /api/files/video-durations`：body `{ paths: string[] }` 一批视频的时长（秒，读不出来为 null），
 *   供网格瓦片在体积旁显示「1:58:20」；
 * - `GET /api/files/markdown?path=<绝对路径>`：读一篇 Markdown 的正文，供文件页的内置预览；
 * - `POST /api/files/open`：body `{ path, app? }` 用外部播放器打开（`app` 优先，其次 IINA，再回落系统默认），返回 `{ app }`；
 * - `POST /api/files/open-editor`：body `{ path, kind? }` 用 VSCode 打开一个文本文件或文件夹（`kind: 'folder'`），
 *   返回实际用上的应用名；
 * - `POST /api/files/open-folder`：body `{ path }` 在访达中打开一个文件夹，返回 `{ app: 'Finder' }`；
 * - `POST /api/files/airdrop`：body `{ targets }` 把一批文件交给系统隔空投送面板
 *   （目标是 `{ path }` 绝对路径或 `{ source, name }` 记录仓库内的相对路径），返回 `{ count }`。
 *
 * 写操作与媒体接口仅限本机宿主中间件，纯静态托管不带这些接口；列表只给摘要，视频内容按需流式读取。
 */

import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream';
import type { ReadStream } from 'node:fs';
import { Router } from 'express';

import type {
  AirdropSource,
  AirdropTarget,
  DirListing,
} from '../../src/contracts/files.ts';

import { isSameOrigin } from '../shared/middleware-host.ts';
import { errorCode } from '../shared/http-error.ts';

import { openAirDrop, warmAirDrop } from './files-airdrop.ts';
import { appIconPng } from './files-app-icons.ts';
import { cropImageFile } from './files-crop.ts';
import { probeVideoDurations, warmDurationHelper } from './files-durations.ts';
import { fileThumb } from './files-thumbs.ts';
import {
  launchAppBundle,
  scanAppResidues,
  uninstallAppBundle,
} from './files-apps.ts';
import { openTrackedStream } from './files-handles.ts';
import { browserImageFile } from './files-images.ts';
import { readMarkdownFile } from './files-markdown.ts';
import {
  openVideoFile,
  openVideoStream,
  parseByteRange,
  saveCapture,
  videoEtag,
} from './files-media.ts';
import {
  openExternalFile,
  openFileInVSCode,
  openFolderInFinder,
  openFolderInVSCode,
} from './files-open.ts';
import { warmNativePicker } from './files-picker.ts';
import { listVideoApps, videoAppBundlePath } from './files-video-apps.ts';
import {
  createFolder,
  deleteEntry,
  homeDirectory,
  listDirectory,
  moveEntry,
  pickDir,
  renameEntry,
  statusForReadError,
} from './files-store.ts';
import { readMemorySpace } from './files-memory.ts';
import { readDirSpace } from './files-space.ts';
import { ejectVolume } from './files-volume.ts';
import { setDesktopWallpaper, warmWallpaperHelper } from './files-wallpaper.ts';

/** 截图请求体上限：一帧 PNG 的 base64 通常几 MB，留出余量但拒绝超大载荷 */
const CAPTURE_BODY_LIMIT = 40 * 1024 * 1024;

/** 裁剪请求体上限：高分辨率 PNG 的 base64 比截图更大，另留一档 */
const CROP_BODY_LIMIT = 80 * 1024 * 1024;

/** 统一的 JSON 错误响应：带了 `code` 就一起回给页面（见 `http-error.ts` 的口径） */
const sendJsonError = (
  res: import('node:http').ServerResponse,
  status: number,
  message: string,
  code?: string,
): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(code ? { code, message } : { message }));
};

/**
 * 路由里的「读盘 / 调系统失败」收口：状态按错误码归类，回包带 `code`。
 * 各处不再自己写 `error instanceof Error ? error.message : 兜底`。
 */
const sendErrorResponse = (
  res: import('node:http').ServerResponse,
  error: unknown,
  failureMessage: string,
): void => {
  sendJsonError(
    res,
    statusForReadError(error),
    error instanceof Error ? error.message : failureMessage,
    errorCode(error),
  );
};

/**
 * 读盘内容的浏览器缓存口径：`private` + 10 分钟，三处读盘接口共用。
 * 目录里的文件随时会被替换，`max-age` 就是「旧字节最多还能撑多久」；过期后视频按 Range 重读、
 * 缩略图与应用图标靠 `ETag` 复验拿 304，所以不往大放——放大了只会让「换了文件还看旧内容」的窗口变长。
 */
const FILE_CACHE_CONTROL = 'private, max-age=600';

/** 时长查询的请求体上限：一条路径最长也就一两百字节，64KB 够一层目录的整批视频 */
const DURATION_BODY_LIMIT = 64 * 1024;

/** 一次最多问多少条：一层目录的视频量远不到这个数，拦住恶意拼出来的一整屏路径 */
const DURATION_PATH_LIMIT = 400;

/** 从 `?dir=` 取目录路径；没带参数返回 null（回落主目录） */
const dirFromUrl = (url: string | undefined): string | null => {
  const query = url?.split('?')[1] ?? '';
  const value = new URLSearchParams(query).get('dir');

  return value && value.length > 0 ? value : null;
};

/**
 * 读 POST JSON body；空 body / 非法 JSON / 超长都按空对象处理。
 * 上限按请求类型给（默认 4KB，截图走更大的额度）。
 */
const readJsonBody = (
  req: import('node:http').IncomingMessage,
  limit = 4096,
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
          parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {},
        );
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });

/** 从 body 取字符串字段；缺失 / 非字符串按空串处理，校验留在 store 层 */
const bodyString = (body: Record<string, unknown>, key: string): string =>
  typeof body[key] === 'string' ? body[key] : '';

/** 从 body 取进程号数组：只留正整数，脏值丢掉（真正的授权判断在推出那一层） */
const bodyPids = (body: Record<string, unknown>, key: string): number[] => {
  const raw = body[key];

  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter(
    (item): item is number => Number.isInteger(item) && (item as number) > 1,
  );
};

/** 从 body 取路径数组：只留非空字符串、去重，并在上限处截断（路径校验在视频那一层） */
const bodyPaths = (body: Record<string, unknown>, key: string): string[] => {
  const raw = body[key];

  if (!Array.isArray(raw)) {
    return [];
  }

  const paths = raw.filter(
    (item): item is string => typeof item === 'string' && item.length > 0,
  );

  return [...new Set(paths)].slice(0, DURATION_PATH_LIMIT);
};

/**
 * 从 body 取隔空投送目标：认 `{ path }` 与 `{ source, name }` 两种形状，认不出的条目丢掉。
 * 路径是否真的存在、仓库键认不认识，都在 `files-airdrop.ts` 那一层判。
 */
const bodyAirdropTargets = (body: Record<string, unknown>): AirdropTarget[] => {
  const raw = body.targets;

  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.flatMap((item): AirdropTarget[] => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }

    const { name, path: filePath, source } = item as Record<string, unknown>;

    if (typeof filePath === 'string' && filePath.trim()) {
      return [{ path: filePath }];
    }

    if (
      typeof source === 'string' &&
      source &&
      typeof name === 'string' &&
      name.trim()
    ) {
      return [{ source: source as AirdropSource, name }];
    }

    return [];
  });
};

/**
 * 把读流递给响应，并保证读流一定被销毁：正常读完、读盘出错、浏览器中途断开（换页、拖进度条）
 * 三种情况都会走到 `pipeline` 的收尾，句柄不会挂到下一次请求上。
 * 这是文件页能正常退出外接盘的前提——本进程只要还开着盘上的文件，系统就不让卸载。
 */
const pipeToResponse = (
  res: import('node:http').ServerResponse,
  stream: ReadStream,
  failureMessage: string,
): void => {
  pipeline(stream, res, (error) => {
    if (error === null || error === undefined) {
      return;
    }

    if (!res.headersSent) {
      sendJsonError(res, 500, failureMessage);

      return;
    }

    res.destroy();
  });
};

/**
 * 流式读一个视频文件：视频元素靠 Range 请求跳转与续播，这里按 `Range` 回 206，
 * 没有 Range 时整份返回。只做 GET / HEAD，不接受写操作。
 */
const serveVideoContent = async (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
): Promise<void> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJsonError(res, 405, '不支持的请求方法');

    return;
  }

  try {
    const url = new URL(req.url ?? '', 'http://localhost');
    const video = await openVideoFile(url.searchParams.get('path') ?? '');
    const range = parseByteRange(req.headers.range, video.size);
    const etag = videoEtag(video);

    res.setHeader('Content-Type', video.mime);
    res.setHeader('Accept-Ranges', 'bytes');
    /*
     * 允许浏览器缓存已读过的字节：同一片子重复打开、来回 seek、翻篇再翻回去都省一次重读。
     * `private` + 10 分钟；文件体积或修改时间一变，`ETag` 就变，旧缓存的 Range 片段自然失效。
     */
    res.setHeader('Cache-Control', FILE_CACHE_CONTROL);
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', new Date(video.mtimeMs).toUTCString());

    // 整份请求可以只靠校验直接回 304；带 Range 的请求照常回 206
    if (!range && req.headers['if-none-match'] === etag) {
      res.statusCode = 304;
      res.removeHeader('Content-Type');
      res.removeHeader('Content-Length');
      res.end();

      return;
    }

    if (range) {
      res.statusCode = 206;
      res.setHeader(
        'Content-Range',
        `bytes ${range.start}-${range.end}/${video.size}`,
      );
      res.setHeader('Content-Length', range.end - range.start + 1);
    } else {
      res.setHeader('Content-Length', video.size);
    }

    if (req.method === 'HEAD') {
      res.end();

      return;
    }

    pipeToResponse(res, openVideoStream(video, range), '读取视频失败');
  } catch (error) {
    sendErrorResponse(res, error, '读取视频失败');
  }
};

/**
 * 图片内容：整份读给浏览器（图片不需要 Range），带正确 MIME 并禁止缓存，
 * 换目录 / 换文件后不会拿到上一张的旧内容。
 */
const serveImageContent = async (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
): Promise<void> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJsonError(res, 405, '不支持的请求方法');

    return;
  }

  try {
    const url = new URL(req.url ?? '', 'http://localhost');
    const requested = url.searchParams.get('path') ?? '';
    /** 图片照常读盘、按需转码（HEIC / TIFF 换成 JPEG） */
    const image = await browserImageFile(requested);

    res.setHeader('Content-Type', image.mime);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', image.size);

    if (req.method === 'HEAD') {
      res.end();

      return;
    }

    pipeToResponse(res, openTrackedStream(image.path), '读取图片失败');
  } catch (error) {
    sendErrorResponse(res, error, '读取图片失败');
  }
};

/**
 * 缩略图 / 应用图标这类派生图收口：整份返回，带 `ETag` 与 `Last-Modified`。
 * 它们的缓存文件路径由源文件的「路径 + 体积 + 修改时间」算出，源文件一改就是新路径、新 ETag；
 * 同一地址过期重取只会回 304，既不重传字节，也不重新转码。
 * 校验取缓存文件自己的「体积 + 修改时间」：同一路径被重写也分得开。
 */
const serveDerivedImage = async (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
  target: string,
  mime: string,
  failureMessage: string,
): Promise<void> => {
  try {
    const info = await stat(target);
    const etag = `W/"${info.size}-${Math.round(info.mtimeMs)}"`;
    const ifNoneMatch = req.headers['if-none-match'];
    const unchanged =
      ifNoneMatch !== undefined &&
      ifNoneMatch
        .split(',')
        .map((value) => value.trim())
        .some((value) => value === '*' || value === etag);

    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', FILE_CACHE_CONTROL);
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', new Date(info.mtimeMs).toUTCString());

    if (unchanged) {
      res.statusCode = 304;
      res.removeHeader('Content-Type');
      res.end();

      return;
    }

    res.setHeader('Content-Length', String(info.size));

    if (req.method === 'HEAD') {
      res.end();

      return;
    }

    pipeToResponse(res, openTrackedStream(target), failureMessage);
  } catch (error) {
    sendErrorResponse(res, error, failureMessage);
  }
};

/**
 * 列表缩略图：图片给缩放后的 JPEG、视频给 QuickLook 抽的一帧 PNG。
 * 转不出来就 404，前端回落分类图标，不拖垮条目本身。
 */
const serveThumb = async (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
): Promise<void> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJsonError(res, 405, '不支持的请求方法');

    return;
  }

  const params = new URL(req.url ?? '', 'http://localhost').searchParams;
  const requested = Number(params.get('size') ?? '');
  const thumb = await fileThumb(
    params.get('path') ?? '',
    Number.isInteger(requested) && requested > 0 ? requested : undefined,
  );

  if (thumb === null) {
    sendJsonError(res, 404, '没有可用的缩略图');

    return;
  }

  await serveDerivedImage(req, res, thumb.path, thumb.mime, '读取缩略图失败');
};

/**
 * 应用图标：取 `.icns` 转好的 PNG 缓存按二进制返回。
 * 没有可用图标时回 204：前端照样回落通用应用图标，但控制台不刷 404 红字
 * ——拿不到图标是常态（新版应用只留 `Assets.car`），不是错误。
 */
const serveAppIcon = async (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
): Promise<void> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJsonError(res, 405, '不支持的请求方法');

    return;
  }

  const url = new URL(req.url ?? '', 'http://localhost');
  const explicitPath = url.searchParams.get('path') ?? '';
  const appName = url.searchParams.get('app') ?? '';
  const bundle =
    explicitPath !== '' ? explicitPath : await videoAppBundlePath(appName);
  const png = bundle === null ? null : await appIconPng(bundle);

  if (png === null) {
    res.statusCode = 204;
    res.end();

    return;
  }

  await serveDerivedImage(req, res, png, 'image/png', '读取应用图标失败');
};

/**
 * 目录浏览插件：读盘归类走 `files-store.ts`，视频流与截图走 `files-media.ts`，
 * 应用包与卸载走 `files-apps.ts`，这里只做请求解析、错误归类与响应收口。
 */
export const warmFileHelpers = (): void => {
  warmNativePicker();
  warmWallpaperHelper();
  warmDurationHelper();
  warmAirDrop();
};

/** @param root 项目根：隔空投送按它推同级记录仓库的目录 */
export const files = (root: string): Router => {
  const router = Router();

  router.use('/api/files', async (req, res) => {
    const pathname = (req.url ?? '').split('?')[0];

    if (pathname === '/content') {
      await serveVideoContent(req, res);

      return;
    }

    if (pathname === '/image') {
      await serveImageContent(req, res);

      return;
    }

    if (pathname === '/thumb') {
      await serveThumb(req, res);

      return;
    }

    if (pathname === '/app-icon') {
      await serveAppIcon(req, res);

      return;
    }

    if (pathname === '/app-residue') {
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      try {
        const appPath = new URL(
          req.url ?? '',
          'http://localhost',
        ).searchParams.get('path');
        const report = await scanAppResidues(appPath ?? '');

        res.end(JSON.stringify({ report }));
      } catch (error) {
        sendErrorResponse(res, error, '读取应用残留失败');
      }

      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    /**
     * 内置 Markdown 预览的正文：整篇读回给弹窗渲染。
     * 只认绝对路径与 `.md` / `.markdown`，别的不读；超大文件让 VSCode 去开。
     */
    if (pathname === '/markdown') {
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      try {
        const markdown = await readMarkdownFile(
          new URL(req.url ?? '', 'http://localhost').searchParams.get('path') ??
            '',
        );

        res.end(JSON.stringify({ markdown }));
      } catch (error) {
        sendErrorResponse(res, error, '读取 Markdown 失败');
      }

      return;
    }

    if (pathname === '/pick-dir') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req);
        const defaultDir =
          typeof body.dir === 'string' && body.dir.length > 0
            ? body.dir
            : undefined;
        const picked = await pickDir(defaultDir);

        res.end(JSON.stringify({ picked }));
      } catch (error) {
        sendErrorResponse(res, error, '选择目录失败');
      }

      return;
    }

    if (pathname === '/video-apps') {
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      try {
        const apps = await listVideoApps();

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ apps }));
      } catch (error) {
        sendErrorResponse(res, error, '读取播放器列表失败');
      }

      return;
    }

    /**
     * 一批视频的时长：网格瓦片在体积旁边显示「1:58:20」。
     * 只收视频路径，别的类型与不存在的一律记 null（瓦片不显示这一项，不算错误）。
     */
    if (pathname === '/video-durations') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req, DURATION_BODY_LIMIT);
        const durations = await probeVideoDurations(bodyPaths(body, 'paths'));

        res.end(JSON.stringify({ durations }));
      } catch (error) {
        sendErrorResponse(res, error, '读取视频时长失败');
      }

      return;
    }

    if (pathname === '/open') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req);
        const app = await openExternalFile(
          bodyString(body, 'path'),
          bodyString(body, 'app') || undefined,
        );

        res.end(JSON.stringify({ app }));
      } catch (error) {
        sendErrorResponse(res, error, '外部打开失败');
      }

      return;
    }

    if (pathname === '/open-editor') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req);
        const target = bodyString(body, 'path');
        const app =
          bodyString(body, 'kind') === 'folder'
            ? await openFolderInVSCode(target)
            : await openFileInVSCode(target);

        res.end(JSON.stringify({ app }));
      } catch (error) {
        sendErrorResponse(res, error, '用 VSCode 打开失败');
      }

      return;
    }

    if (pathname === '/open-folder') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req);
        const app = await openFolderInFinder(bodyString(body, 'path'));

        res.end(JSON.stringify({ app }));
      } catch (error) {
        sendErrorResponse(res, error, '在访达中打开失败');
      }

      return;
    }

    if (pathname === '/airdrop') {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(req);
        const count = await openAirDrop(root, bodyAirdropTargets(body));

        res.end(JSON.stringify({ count }));
      } catch (error) {
        sendErrorResponse(res, error, '隔空投送失败');
      }

      return;
    }

    if (
      pathname === '/new-folder' ||
      pathname === '/rename' ||
      pathname === '/move' ||
      pathname === '/delete' ||
      pathname === '/open-app' ||
      pathname === '/uninstall-app' ||
      pathname === '/eject' ||
      pathname === '/capture' ||
      pathname === '/crop' ||
      pathname === '/wallpaper'
    ) {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      if (!isSameOrigin(req)) {
        res.statusCode = 403;
        res.end(JSON.stringify({ message: '跨站请求被拒绝' }));

        return;
      }

      try {
        const body = await readJsonBody(
          req,
          pathname === '/capture'
            ? CAPTURE_BODY_LIMIT
            : pathname === '/crop'
              ? CROP_BODY_LIMIT
              : undefined,
        );

        if (pathname === '/capture') {
          const capture = await saveCapture(
            bodyString(body, 'dataUrl'),
            bodyString(body, 'dir'),
          );

          res.end(JSON.stringify({ capture }));
        } else if (pathname === '/crop') {
          const crop = await cropImageFile(
            bodyString(body, 'path'),
            bodyString(body, 'dataUrl'),
            bodyString(body, 'mode'),
            bodyString(body, 'dir'),
          );

          res.end(JSON.stringify({ crop }));
        } else if (pathname === '/new-folder') {
          const entry = await createFolder(bodyString(body, 'dir'));

          res.end(JSON.stringify({ entry }));
        } else if (pathname === '/rename') {
          const entry = await renameEntry(
            bodyString(body, 'path'),
            bodyString(body, 'name'),
          );

          res.end(JSON.stringify({ entry }));
        } else if (pathname === '/move') {
          await moveEntry(
            bodyString(body, 'source'),
            bodyString(body, 'targetDir'),
          );

          res.end(JSON.stringify({ ok: true }));
        } else if (pathname === '/delete') {
          await deleteEntry(bodyString(body, 'path'));

          res.end(JSON.stringify({ ok: true }));
        } else if (pathname === '/eject') {
          const result = await ejectVolume(
            bodyString(body, 'dir'),
            bodyPids(body, 'killPids'),
          );

          res.end(JSON.stringify({ result }));
        } else if (pathname === '/open-app') {
          const launched = await launchAppBundle(bodyString(body, 'path'));

          res.end(JSON.stringify({ launched }));
        } else if (pathname === '/wallpaper') {
          const wallpaper = await setDesktopWallpaper(bodyString(body, 'path'));

          res.end(JSON.stringify({ wallpaper }));
        } else {
          const result = await uninstallAppBundle(bodyString(body, 'path'));

          res.end(JSON.stringify({ result }));
        }
      } catch (error) {
        sendErrorResponse(res, error, '操作失败');
      }

      return;
    }

    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.end(JSON.stringify({ message: '不支持的请求方法' }));

      return;
    }

    const dir = dirFromUrl(req.url) ?? homeDirectory();

    try {
      const listing = await listDirectory(dir);
      // 空间与内存只是附加信息：读的是刚校验过的目录，读不到就是 null，不拖垮这次列表
      const [space, memory] = await Promise.all([
        readDirSpace(listing.path),
        readMemorySpace(),
      ]);

      res.end(
        JSON.stringify({
          listing: { ...listing, space, memory } satisfies DirListing,
        }),
      );
    } catch (error) {
      sendErrorResponse(res, error, '读取目录失败');
    }
  });
  return router;
};
