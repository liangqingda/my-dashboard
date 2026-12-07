/**
 * 内置 Markdown 预览的数据访问：按路径读整篇正文。
 * 与列表 / 媒体接口同一套开发态守卫与错误文案口径；正文读进内存后交给弹窗渲染。
 */

import { ensureLocalCapable } from '@/utils/app-mode';
import { fetchJson } from '@/utils/http';
import { isObject } from '@/utils/is-object';

const MARKDOWN_ENDPOINT = '/api/files/markdown';

/** 回包里只有 `markdown` 一个字段：认不出就是格式不对 */
const parseMarkdown = (payload: unknown): string | null =>
  isObject(payload) && typeof payload.markdown === 'string'
    ? payload.markdown
    : null;

/**
 * 读一篇 Markdown 的正文：内置预览弹窗按路径取整篇。
 * 只读 `.md` / `.markdown`；非 Markdown、超大文件由中间件拒绝，错误原文直接进提示。
 */
export const fetchMarkdown = async (
  pathValue: string,
  signal?: AbortSignal,
): Promise<string> => {
  if (!(await ensureLocalCapable())) {
    throw new Error('当前宿主没有本机接口，读不到本地文件');
  }

  return fetchJson(
    `${MARKDOWN_ENDPOINT}?path=${encodeURIComponent(pathValue)}`,
    {
      failureMessage: '读取 Markdown 失败',
      parse: parseMarkdown,
      payloadLabel: 'Markdown 回执',
      signal,
    },
  );
};
