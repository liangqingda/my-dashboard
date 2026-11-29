/**
 * Markdown 内置预览的取数侧：只读这一类文件的正文，给页面弹窗渲染。
 *
 * 列表接口仍然只给摘要；这一条单独开，是因为预览要把整篇塞进渲染器。
 * 文件在 iCloud 里只剩云端占位时，先触发下载再读——否则读到的是空壳。
 */

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

import { ensureLocalDownloaded } from './files-cloud.ts';
import { isMarkdownFileName } from './files-store.ts';

/** 单篇上限：再大就不在浏览器里硬啃，提示改用编辑器（这一页不给 Markdown 挂 VSCode 入口，别承诺按钮） */
const MAX_MARKDOWN_BYTES = 8 * 1024 * 1024;

/** 带 `code` 的错误：路由壳据此归类成 HTTP 状态码 */
const withCode = (message: string, code: string): Error => {
  const error = new Error(message) as Error & { code?: string };

  error.code = code;

  return error;
};

/** 取 Node 错误上的 `code`；不是错误对象时返回空串 */
const errorCode = (error: unknown): string =>
  error && typeof error === 'object' && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';

/**
 * 读一篇 Markdown 的正文。
 *
 * 只收绝对路径、必须是 `.md` / `.markdown` 常规文件；相对路径、目录、别的扩展名都拒收——
 * 预览入口只该读用户点的那一篇，不顺着路径打开任意文件。
 */
export const readMarkdownFile = async (input: string): Promise<string> => {
  const trimmed = input.trim();

  if (!trimmed) {
    throw withCode('缺少文件路径', 'ENOENT');
  }

  if (!path.isAbsolute(trimmed)) {
    throw withCode('文件路径必须是绝对路径', 'EINVAL');
  }

  const filePath = path.resolve(trimmed);

  if (!isMarkdownFileName(path.basename(filePath))) {
    throw withCode('内置预览只支持 Markdown 文件', 'EINVAL');
  }

  let info;

  try {
    info = await stat(filePath);
  } catch (error) {
    const code = errorCode(error) || 'ENOENT';

    throw withCode(
      code === 'ENOENT' ? `文件不存在：${filePath}` : '读取文件失败',
      code,
    );
  }

  if (!info.isFile()) {
    throw withCode('文件路径不是常规文件', 'EINVAL');
  }

  if (info.size > MAX_MARKDOWN_BYTES) {
    throw withCode('Markdown 超过 8 MB，内置预览暂不支持，请在编辑器中打开', 'EFBIG');
  }

  await ensureLocalDownloaded(filePath);

  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    throw withCode(
      errorCode(error) === 'EACCES' ? '没有权限读取这个文件' : '读取 Markdown 失败',
      errorCode(error) || 'EIO',
    );
  }
};
