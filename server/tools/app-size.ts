/**
 * 读构建产物包的体积：只累加 regular 文件的 apparent size，供工具卡片上「体积 · 时间」一行展示。
 *
 * 体积是附加信息：包还没构建过、路径不可读或不是目录时一律返回 `null`，页面隐藏这一段，
 * 不能因为读不到包就让工具清单请求失败。
 */

import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';

/**
 * 递归累加目录下 regular 文件的字节数。符号链接一律跳过：不跟出去算目标体积，
 * 也避免链接成环导致死循环。
 */
const walkDirectory = async (dir: string): Promise<number> => {
  const entries = await readdir(dir, { withFileTypes: true });
  let total = 0;

  for (const entry of entries) {
    const child = path.join(dir, entry.name);

    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      total += await walkDirectory(child);
    } else if (entry.isFile()) {
      total += (await lstat(child)).size;
    }
  }

  return total;
};

/**
 * 读 App 产物包目录的总体积。
 *
 * @param bundlePath 产物包目录的绝对路径
 * @returns 字节数；读不到或不是目录时返回 `null`
 */
export const readBundleSize = async (bundlePath: string): Promise<number | null> => {
  try {
    const info = await lstat(bundlePath);

    if (!info.isDirectory()) {
      return null;
    }

    return await walkDirectory(bundlePath);
  } catch {
    return null;
  }
};
