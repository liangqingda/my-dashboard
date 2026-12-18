/**
 * 视频的三条接口：本机能播放视频的应用列表（设置里的「外部应用」下拉）、
 * 把某个视频交给外部播放器打开，以及一批视频的时长（瓦片体积旁那条 `1:58:20`）。
 *
 * 扫描、判断与读时长都在 Vite 中间件（`server/files/files-video-apps.ts`、`files-open.ts`、
 * `files-durations.ts`），这里只发请求、把回执收窄；静态构建下这些接口不存在，直接给出可读的错。
 */

import { ensureLocalCapable } from '@/utils/app-mode';
import { fetchJson } from '@/utils/http';

import type { VideoAppOption, VideoDuration } from '../types';

const VIDEO_APPS_ENDPOINT = '/api/files/video-apps';
const VIDEO_DURATIONS_ENDPOINT = '/api/files/video-durations';

/** 时长缓存的条数上限：同一页面停留里翻过的目录不会多到要留更多 */
const DURATION_CACHE_LIMIT = 4000;

/** 播放器列表：只留名字非空的项；回执不是 `{ apps: [...] }` 就当格式不对 */
const normalizeVideoApps = (payload: unknown): VideoAppOption[] | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const { apps } = payload as { apps?: unknown };

  if (!Array.isArray(apps)) {
    return null;
  }

  return apps.flatMap((item) => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }

    const { name, path } = item as { name?: unknown; path?: unknown };

    return typeof name === 'string' && name
      ? [{ name, path: typeof path === 'string' ? path : '' }]
      : [];
  });
};

/** 真正发请求那一步：缓存只包这一层，失败时能整块丢掉重来 */
const requestVideoApps = (): Promise<VideoAppOption[]> =>
  fetchJson(VIDEO_APPS_ENDPOINT, {
    failureMessage: '读取播放器列表失败',
    parse: normalizeVideoApps,
    payloadLabel: '播放器列表',
  });

/**
 * 页面级缓存：扫应用目录要读十几个 `Info.plist`，设置面板反复开关不该每次都重扫。
 * 一次进页面只扫一遍——进页面时由 `FilesActions` 清空，所以装完新播放器刷新页面就能看到。
 * 失败不缓存（下次打开面板会重试）。
 */
let videoAppsRequest: Promise<VideoAppOption[]> | null = null;

/** 清掉缓存：进页面时调一次，让本次停留内共用同一份结果 */
export const resetVideoAppsCache = (): void => {
  videoAppsRequest = null;
};

/** 能播放视频的本机应用：设置面板里的下拉选项，同一次页面停留内只请求一次 */
export const fetchVideoApps = async (): Promise<VideoAppOption[]> => {
  if (!(await ensureLocalCapable())) {
    throw new Error('当前宿主没有本机接口，读不到播放器列表');
  }

  videoAppsRequest ??= requestVideoApps().catch((caught: unknown) => {
    videoAppsRequest = null;
    throw caught;
  });

  return videoAppsRequest;
};

/** 回执只认 `{ durations: { [路径]: 秒 | null } }`；形状不对整份丢掉 */
const normalizeDurations = (
  payload: unknown,
): Record<string, VideoDuration> | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const { durations } = payload as { durations?: unknown };

  if (typeof durations !== 'object' || durations === null) {
    return null;
  }

  const result: Record<string, VideoDuration> = {};

  for (const [path, value] of Object.entries(
    durations as Record<string, unknown>,
  )) {
    result[path] =
      typeof value === 'number' && Number.isFinite(value) && value > 0
        ? value
        : null;
  }

  return result;
};

/**
 * 已经问过的时长：路径 → 秒数（读不出来记 null）。
 * 中间件自己也缓存，但按路径留在页面这一层能省掉整趟往返——切回看过的目录不再发请求。
 * 只按路径记：同一路径的视频被换掉后，刷新页面才会拿到新时长（本地自用，不为它多带体积与修改时间）。
 */
const durationCache = new Map<string, VideoDuration>();

/** 记一条结果；满了先丢最早进来的那条 */
const rememberDuration = (path: string, value: VideoDuration): void => {
  if (!durationCache.has(path) && durationCache.size >= DURATION_CACHE_LIMIT) {
    const oldest = durationCache.keys().next();

    if (!oldest.done) {
      durationCache.delete(oldest.value);
    }
  }

  durationCache.set(path, value);
};

/**
 * 页面缓存里已经问过的那一条：没问过返回 `undefined`。
 * 瓦片层用它先把已知的时长直接画出来，不必等这一层再问一遍。
 */
export const peekVideoDuration = (path: string): VideoDuration | undefined =>
  durationCache.get(path);

/**
 * 一批视频的时长（秒）。只问还没问过的那几条，其余直接读缓存。
 * 读不出来（非视频、不存在、容器解不出）回 null，瓦片只是不显示这一项，不算失败。
 */
export const fetchVideoDurations = async (
  paths: readonly string[],
): Promise<ReadonlyMap<string, VideoDuration>> => {
  const missing = [...new Set(paths)].filter(
    (path) => !durationCache.has(path),
  );

  if (missing.length > 0) {
    if (!(await ensureLocalCapable())) {
      throw new Error('当前宿主没有本机接口，读不到视频时长');
    }

    const durations = await fetchJson(VIDEO_DURATIONS_ENDPOINT, {
      body: { paths: missing },
      failureMessage: '读取视频时长失败',
      method: 'POST',
      parse: normalizeDurations,
      payloadLabel: '视频时长',
    });

    for (const path of missing) {
      rememberDuration(path, durations[path] ?? null);
    }
  }

  return new Map(
    paths.map((path) => [path, durationCache.get(path) ?? null]),
  );
};

export { openFileExternally } from '@/utils/open-file';
