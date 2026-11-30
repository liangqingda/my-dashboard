/**
 * 系统目录选择框：文件页、相册页与系统设置挑背景图共用这一套调用。
 *
 * 走文件中间件的 `POST /api/files/pick-dir`（原生 `NSOpenPanel`，不可用时回落 `osascript`）；
 * 取消返回 `{ cancelled: true }`，不当作错误。
 */

import { readHttpErrorMessage } from '@/utils/error';

/** 选择器返回值：选中给绝对路径，取消给 cancelled */
export type PickedDir = { path: string } | { cancelled: true };

/** 请求口径：开发态必须实时，静态构建不读这个接口 */
const REQUEST_INIT: RequestInit = import.meta.env.DEV
  ? { cache: 'no-store' }
  : {};

/** 归一化选择器返回的那一条；格式不对返回 null，调用方按错误态处理 */
const normalizePicked = (raw: unknown): PickedDir | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  if ('cancelled' in raw) {
    return { cancelled: true };
  }

  const path = 'path' in raw && typeof raw.path === 'string' ? raw.path : '';

  return path ? { path } : null;
};

/**
 * 调起系统目录选择框。
 *
 * @param defaultDir 打开时定位到的目录；null 交给系统默认位置
 * @throws 静态构建、接口失败或响应格式不符时抛出可展示原因
 */
export const pickPickedDir = async (
  defaultDir: string | null,
  signal?: AbortSignal,
): Promise<PickedDir> => {
  if (!import.meta.env.DEV) {
    throw new Error('静态构建不支持读取本地目录，请在开发模式下打开');
  }

  const response = await fetch('/api/files/pick-dir', {
    ...REQUEST_INIT,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(defaultDir ? { dir: defaultDir } : {}),
    signal,
  });

  if (!response.ok) {
    throw new Error(
      await readHttpErrorMessage(response, `选择目录失败（HTTP ${response.status}）`),
    );
  }

  const payload: unknown = await response.json();
  const rawPicked =
    typeof payload === 'object' && payload !== null && 'picked' in payload
      ? (payload).picked
      : null;
  const picked = normalizePicked(rawPicked);

  if (picked === null) {
    throw new Error('目录数据格式不符合预期');
  }

  return picked;
};

/** 同 `pickPickedDir`，只要选中的路径；取消返回 null */
export const pickDirectory = async (
  defaultDir: string | null,
  signal?: AbortSignal,
): Promise<string | null> => {
  const picked = await pickPickedDir(defaultDir, signal);

  return 'path' in picked ? picked.path : null;
};
