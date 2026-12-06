/**
 * 系统目录选择框：文件页与系统设置挑背景图共用这一套调用。
 *
 * 走文件中间件的 `POST /api/files/pick-dir`（原生 `NSOpenPanel`，不可用时回落 `osascript`）；
 * 取消返回 `{ cancelled: true }`，不当作错误。
 */

import { isLocalCapable } from '@/utils/app-mode';
import { fetchJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

/** 选择器返回值：选中给绝对路径，取消给 cancelled */
export type PickedDir = { path: string } | { cancelled: true };

/** 归一化选择器返回的那一条；格式不对返回 null，调用方按错误态处理 */
const normalizePicked = (raw: unknown): PickedDir | null => {
  if (!isObject(raw)) {
    return null;
  }

  if ('cancelled' in raw) {
    return { cancelled: true };
  }

  const path = typeof raw.path === 'string' ? raw.path : '';

  return path ? { path } : null;
};

/**
 * 调起系统目录选择框。
 *
 * @param defaultDir 打开时定位到的目录；null 交给系统默认位置
 * @throws 静态构建、接口失败或响应格式不符时抛出可展示原因
 */
export const pickDirResult = async (
  defaultDir: string | null,
  signal?: AbortSignal,
): Promise<PickedDir> => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，不能调起目录选择框');
  }

  return fetchJson<PickedDir>('/api/files/pick-dir', {
    body: defaultDir ? { dir: defaultDir } : {},
    failureMessage: '选择目录失败',
    method: 'POST',
    parse: (payload) => normalizePicked(isObject(payload) ? payload.picked : null),
    payloadLabel: '目录数据',
    signal,
  });
};

/** 同 `pickDirResult`，只要选中的路径；取消返回 null */
export const pickDirPath = async (
  defaultDir: string | null,
  signal?: AbortSignal,
): Promise<string | null> => {
  const picked = await pickDirResult(defaultDir, signal);

  return 'path' in picked ? picked.path : null;
};
