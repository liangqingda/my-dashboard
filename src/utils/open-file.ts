/**
 * 把本机文件 / 文件夹交给外部应用打开：程序坞窗口、文件页与「用 VSCode 打开」共用这几条接口。
 * 只在带本机中间件的宿主可用（纯静态托管没有这些接口）；失败沿用 HTTP 错误文案。
 */

import { localRequestInit } from '@/utils/app-mode';
import { readHttpErrorMessage } from '@/utils/error';

const OPEN_ENDPOINT = '/api/files/open';
const OPEN_EDITOR_ENDPOINT = '/api/files/open-editor';
const OPEN_FOLDER_ENDPOINT = '/api/files/open-folder';

/** 外部打开的回执：实际用上的应用名，`default` 表示系统默认应用；其它一律当格式不对 */
const normalizeOpenAppResponse = (payload: unknown): string | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const { app } = payload as { app?: unknown };

  return typeof app === 'string' && app ? app : null;
};

/**
 * 向「外部打开」接口发一次请求，返回实际用上的应用名。
 * 三个入口只差路径与回执文案，请求与回执校验收在这里一份。
 */
const requestOpen = async (
  endpoint: string,
  body: Record<string, string>,
  failureLabel: string,
): Promise<string> => {
  const response = await fetch(endpoint, {
    ...localRequestInit(),
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(
      await readHttpErrorMessage(
        response,
        `${failureLabel}（HTTP ${response.status}）`,
      ),
    );
  }

  const payload: unknown = await response.json();
  const app = normalizeOpenAppResponse(payload);

  if (app === null) {
    throw new Error(`${failureLabel}：回执格式不符合预期`);
  }

  return app;
};

/**
 * 用外部播放器打开一个视频：给定的应用优先，其次 IINA，再回落系统默认应用。
 *
 * @returns 实际用上的应用名；`default` 表示系统默认应用
 */
export const openFileExternally = (
  pathValue: string,
  appName?: string,
): Promise<string> =>
  requestOpen(
    OPEN_ENDPOINT,
    { path: pathValue, ...(appName ? { app: appName } : {}) },
    '外部打开失败',
  );

/** 用 VSCode 打开时的目标类型：文件夹要按目录挂进窗口，校验口径也不同 */
export type VSCodeTargetKind = 'file' | 'folder';

/**
 * 用 VSCode 打开一个本机路径：文本文件按文本打开，文件夹作为工作目录。
 * 只认 VSCode（正式版，其次 Insiders），不回落外部播放器或系统默认应用——那是
 * `openFileExternally` 的语义。
 *
 * @returns 实际用上的应用名
 */
export const openInVSCode = (
  pathValue: string,
  kind: VSCodeTargetKind = 'file',
): Promise<string> =>
  requestOpen(
    OPEN_EDITOR_ENDPOINT,
    { path: pathValue, kind },
    '用 VSCode 打开失败',
  );

/**
 * 在访达中打开一个本机文件夹：交给系统 `open`，目录落在一个访达窗口。
 *
 * @returns 实际用上的应用名（`Finder`）
 */
export const openFolderInFinder = (pathValue: string): Promise<string> =>
  requestOpen(OPEN_FOLDER_ENDPOINT, { path: pathValue }, '在访达中打开失败');
