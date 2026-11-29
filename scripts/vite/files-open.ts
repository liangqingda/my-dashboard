/**
 * 用外部播放器打开本机文件：把绕开浏览器的路径留在这里。
 *
 * 浏览器只认它支持的容器与编码，硬解能力也远不如本地播放器（mpv / IINA）：
 * 遇到大码率 HEVC、mkv 这类片子，「交给本地播放器」比在弹窗里等它软解快得多。
 * 这里只做入参校验与 `open` 调用，路由壳只回「用的哪个应用」。
 */

import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import path from 'node:path';

/** 首选的外部播放器（macOS 下按应用名调起，不写死安装路径） */
const PREFERRED_PLAYER = 'IINA';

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
 * 校验一个可打开的文件：必须是绝对路径、必须存在、必须是常规文件。
 * 相对路径不收——拼到进程 cwd 上打开的不是用户点的那一个。
 */
export const resolveOpenableFile = async (input: string): Promise<string> => {
  const trimmed = input.trim();

  if (!trimmed) {
    throw withCode('缺少文件路径', 'ENOENT');
  }

  if (!path.isAbsolute(trimmed)) {
    throw withCode('文件路径必须是绝对路径', 'EINVAL');
  }

  const filePath = path.resolve(trimmed);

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

  return filePath;
};

/** 调一次 `open`；非 0 退出码按失败处理（找不到指定应用也是非 0） */
const runOpen = (args: readonly string[]): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn('open', [...args], { stdio: 'ignore' });

    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) {
        resolve();

        return;
      }

      reject(withCode('调起外部应用失败', 'EIO'));
    });
  });

/**
 * 打开结果：实际用上的应用名，`default` 表示回落到系统默认应用。
 * 名字原样返回给前端，提示里直接说「已用 IINA 打开」。
 */
export type ExternalOpenApp = string;

/**
 * 用外部应用打开一个文件：
 * - 传了 `preferredApp` 就先用它，调不起来（没装 / 名字不对）再按后面的顺序回落；
 * - 没传就照老规矩先用 IINA；
 * - 都不行才用系统默认应用（`open <path>`）。
 * 只有 macOS 有这套；其它平台直接报不支持，而不是悄悄改成别的行为。
 */
export const openExternalFile = async (
  input: string,
  preferredApp?: string,
): Promise<ExternalOpenApp> => {
  if (process.platform !== 'darwin') {
    throw withCode('只有 macOS 支持用外部应用打开', 'ENOTSUP');
  }

  const filePath = await resolveOpenableFile(input);
  const appName = preferredApp?.trim();

  if (appName) {
    try {
      await runOpen(['-a', appName, filePath]);

      return appName;
    } catch {
      // 指定的应用不存在或起不来：继续往下回落，不把这次点击变成一次报错
    }
  }

  try {
    await runOpen(['-a', PREFERRED_PLAYER, filePath]);

    return PREFERRED_PLAYER;
  } catch {
    await runOpen([filePath]);

    return 'default';
  }
};

/** 能当 VSCode 用的应用名，按优先级排；只装在 Insiders 版上也照样能打开 */
const EDITOR_APPS = ['Visual Studio Code', 'Visual Studio Code - Insiders'] as const;

/**
 * 用 VSCode 打开一个文本文件：只认 VSCode，不回落播放器或系统默认应用。
 * 文件类型能不能交给它由列表侧的 `isEditorOpenableName` 先判，这里只校验路径。
 *
 * @returns 实际用上的应用名（正式版 / Insiders）
 */
export const openFileInVSCode = async (input: string): Promise<ExternalOpenApp> => {
  if (process.platform !== 'darwin') {
    throw withCode('只有 macOS 支持用 VSCode 打开', 'ENOTSUP');
  }

  const filePath = await resolveOpenableFile(input);

  for (const appName of EDITOR_APPS) {
    try {
      await runOpen(['-a', appName, filePath]);

      return appName;
    } catch {
      // 这一版没装：换下一个；都不行再报错，不悄悄换成别的应用
    }
  }

  throw withCode('没有找到 Visual Studio Code，请先安装后再试', 'ENOENT');
};
