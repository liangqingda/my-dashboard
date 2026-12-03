/**
 * 把本机文件交给外部应用打开：程序坞窗口、文件页与「用 VSCode 打开」共用这条接口。
 * 只在带本机中间件的宿主可用（纯静态托管没有这些接口）；失败沿用 HTTP 错误文案。
 */

import { localRequestInit } from '@/utils/app-mode';
import { readHttpErrorMessage } from '@/utils/error';

const OPEN_ENDPOINT = '/api/files/open';
const OPEN_EDITOR_ENDPOINT = '/api/files/open-editor';

/** 外部打开的回执：实际用上的应用名，`default` 表示系统默认应用；其它一律当格式不对 */
const normalizeOpenAppResponse = (payload: unknown): string | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const { app } = payload as { app?: unknown };

  return typeof app === 'string' && app ? app : null;
};

/**
 * 用外部播放器打开一个视频：给定的应用优先，其次 IINA，再回落系统默认应用。
 *
 * @returns 实际用上的应用名；`default` 表示系统默认应用
 */
export const openFileExternally = async (
  pathValue: string,
  appName?: string,
): Promise<string> => {
  const response = await fetch(OPEN_ENDPOINT, {
    ...localRequestInit(),
    body: JSON.stringify({ path: pathValue, ...(appName ? { app: appName } : {}) }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(
      await readHttpErrorMessage(
        response,
        `外部打开失败（HTTP ${response.status}）`,
      ),
    );
  }

  const payload: unknown = await response.json();
  const app = normalizeOpenAppResponse(payload);

  if (app === null) {
    throw new Error('外部打开回执格式不符合预期');
  }

  return app;
};

/**
 * 用 VSCode 打开一个文本文件：只认 VSCode（正式版，其次 Insiders），
 * 不回落外部播放器或系统默认应用——那是 `openFileExternally` 的语义。
 *
 * @returns 实际用上的应用名
 */
export const openFileInVSCode = async (pathValue: string): Promise<string> => {
  const response = await fetch(OPEN_EDITOR_ENDPOINT, {
    ...localRequestInit(),
    body: JSON.stringify({ path: pathValue }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error(
      await readHttpErrorMessage(
        response,
        `用 VSCode 打开失败（HTTP ${response.status}）`,
      ),
    );
  }

  const payload: unknown = await response.json();
  const app = normalizeOpenAppResponse(payload);

  if (app === null) {
    throw new Error('用 VSCode 打开的回执格式不符合预期');
  }

  return app;
};
