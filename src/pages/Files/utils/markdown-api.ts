/**
 * 内置 Markdown 预览的数据访问：按路径读整篇正文。
 * 与列表 / 媒体接口同一套开发态守卫与错误文案口径；正文读进内存后交给弹窗渲染。
 */

import { readHttpErrorMessage } from '@/utils/error';

import { isObject } from './normalize-primitives';

const MARKDOWN_ENDPOINT = '/api/files/markdown';

/** 取数请求的缓存策略：开发态必须实时，静态产物不读这个接口 */
const REQUEST_INIT: RequestInit = import.meta.env.DEV
  ? { cache: 'no-store' }
  : {};

/**
 * 读一篇 Markdown 的正文：内置预览弹窗按路径取整篇。
 * 只读 `.md` / `.markdown`；非 Markdown、超大文件由中间件拒绝，错误原文直接进提示。
 */
export const fetchMarkdown = async (
  pathValue: string,
  signal?: AbortSignal,
): Promise<string> => {
  if (!import.meta.env.DEV) {
    throw new Error('静态构建不支持读取本地文件，请在开发模式下打开');
  }

  const response = await fetch(
    `${MARKDOWN_ENDPOINT}?path=${encodeURIComponent(pathValue)}`,
    { ...REQUEST_INIT, signal },
  );

  if (!response.ok) {
    throw new Error(
      await readHttpErrorMessage(
        response,
        `读取 Markdown 失败（HTTP ${response.status}）`,
      ),
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error('Markdown 回执不是有效的 JSON');
  }

  if (!isObject(payload) || typeof payload.markdown !== 'string') {
    throw new Error('Markdown 回执格式不符合预期');
  }

  return payload.markdown;
};
