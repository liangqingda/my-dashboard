/**
 * 占用排行：标题栏「存储」「内存」标签点开的弹窗数据。只服务于文件浏览页，
 * 每次打开弹窗现取一次，不在后台轮询。
 *
 * - 内存：`ps -o pid=,comm=,rss=` 读每个进程的常驻内存（RSS，页为单位），按字节从高到低
 *   取前 10；RSS 是进程留在物理内存里的页数，与活动监视器「内存」一列同一口径。
 * - 存储：汇总用户主目录直属文件夹的递归大小（直属文件也单列），按字节从高到低取前 10；
 *   目录大小走 `du -sk`，一条命令拿到整棵树的占用，不逐层 stat 几万条文件。
 *
 * 读不到（非 macOS / 命令不可用 / 输出认不出）一律回空清单，页面如实展示「没有读到条目」，
 * 不假装排出来一份。
 */

import { execFile } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import type { Dirent } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 排行里的一条：名字、占用字节；存储这一档另带条目所在路径 */
export type UsageTopItem = {
  /** 显示名：进程 comm 或目录 / 文件名 */
  name: string;
  /** 占用字节（内存为 RSS，存储为目录递归大小 / 文件大小） */
  bytes: number;
  /** 存储条目的绝对路径；内存条目为 null */
  path: string | null;
};

/** 内存排行：`ps` 一行里取出的原始字段 */
type ProcessRssRow = {
  pid: number;
  name: string;
  /** RSS 页数：macOS / Linux 都按页计量，配合页大小换字节 */
  rssPages: number;
};

/** 排名条数：弹窗只列占用最高的前 10 */
export const USAGE_TOP_LIMIT = 10;

/**
 * 进程名基底：取可执行文件名（剥掉路径与 `.app` 后缀）；comm 本身就是裸名时原样保留。
 * 同名的多个实例（渲染进程 / 子进程）随后合并到一条，避免榜单被同一家填满。
 */
const baseProcessName = (raw: string): string => {
  const trimmed = raw.trim();
  const base = path.basename(trimmed).replace(/\.app$/i, '');

  return base || trimmed;
};

/** 解析 `ps -o pid=,comm=,rss=` 的一行：形如 `1234 /Applications/App.app/…/app 48213`，认不出返回 null */
export const parseProcessRssRow = (line: string): ProcessRssRow | null => {
  const match = /^\s*(\d+)\s+(\S+)\s+(\d+)\s*$/.exec(line);

  if (match === null) {
    return null;
  }

  const pid = Number(match[1]);
  const rssPages = Number(match[3]);

  if (!Number.isInteger(pid) || pid <= 1 || !Number.isFinite(rssPages)) {
    return null;
  }

  return { name: match[2], pid, rssPages };
};

/** 累加同名进程：多个实例（渲染进程 / 子进程）的 RSS 合到一条上，避免榜单被同一家填满 */
const mergeByProcessName = (
  rows: readonly ProcessRssRow[],
  pageBytes: number,
): UsageTopItem[] => {
  const merged = new Map<string, number>();

  for (const row of rows) {
    const name = baseProcessName(row.name);
    const bytes = row.rssPages * pageBytes;

    merged.set(name, (merged.get(name) ?? 0) + bytes);
  }

  return [...merged.entries()].map(([name, bytes]) => ({
    bytes,
    name,
    path: null,
  }));
};

/** 读当前系统的内存页大小；读不到退回 4096（Intel 默认档） */
const readPageBytes = async (): Promise<number> => {
  try {
    const { stdout } = await execFileAsync('sysctl', ['-n', 'hw.pagesize']);
    const pagesize = Number(stdout.trim());

    return Number.isFinite(pagesize) && pagesize > 0 ? pagesize : 4096;
  } catch {
    return 4096;
  }
};

/** 内存占用排行：按 RSS 从高到低取前 10；读不到返回空清单 */
export const readMemoryUsageTop = async (): Promise<UsageTopItem[]> => {
  let stdout = '';

  try {
    const result = await execFileAsync(
      'ps',
      ['-ww', '-axo', 'pid=,comm=,rss='],
      { timeout: 10_000, maxBuffer: 16 * 1024 * 1024 },
    );

    stdout = result.stdout;
  } catch {
    return [];
  }

  const pageBytes = await readPageBytes();
  const rows = stdout
    .split('\n')
    .flatMap((line) => {
      const row = parseProcessRssRow(line);

      return row === null ? [] : [row];
    });

  return mergeByProcessName(rows, pageBytes)
    .sort((left, right) => right.bytes - left.bytes)
    .slice(0, USAGE_TOP_LIMIT);
};

/** 解析 `du -sk` 的一行：`123456\t/Users/lqd/Downloads`，认不出返回 null */
export const parseDuRow = (line: string): { bytes: number; path: string } | null => {
  const match = /^\s*(\d+)\s+(.+?)\s*$/.exec(line);

  if (match === null) {
    return null;
  }

  return { bytes: Number(match[1]) * 1024, path: match[2] };
};

/** 过滤扫描目标：隐藏项、符号链接不汇总（与目录列表同一口径），应用包按整条算 */
const isScannedName = (name: string): boolean =>
  !name.startsWith('.') && name !== '..';

/**
 * 存储占用排行：汇总主目录直属文件夹的递归大小与直属文件，按字节从高到低取前 10。
 * 目录大小交给 `du -sk` 一次批量算；单文件用自身大小。读不到返回空清单。
 */
export const readStorageUsageTop = async (): Promise<UsageTopItem[]> => {
  const home = homedir();
  let entries: Dirent[] = [];

  try {
    entries = await readdir(home, { withFileTypes: true });
  } catch {
    return [];
  }

  const directories: string[] = [];
  const files: UsageTopItem[] = [];

  for (const entry of entries) {
    if (!isScannedName(entry.name) || entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      directories.push(path.join(home, entry.name));
    } else if (entry.isFile()) {
      const entryPath = path.join(home, entry.name);

      await stat(entryPath)
        .then((info) => {
          files.push({
            bytes: info.size,
            name: entry.name,
            path: entryPath,
          });
        })
        .catch(() => undefined);
    }
  }

  const folders: UsageTopItem[] = [];

  if (directories.length > 0) {
    try {
      const { stdout } = await execFileAsync(
        'du',
        ['-sk', ...directories],
        { timeout: 30_000, maxBuffer: 16 * 1024 * 1024 },
      );

      for (const line of stdout.split('\n')) {
        const row = parseDuRow(line);

        if (row !== null) {
          folders.push({
            bytes: row.bytes,
            name: path.basename(row.path),
            path: row.path,
          });
        }
      }
    } catch {
      // du 整体失败时只回空清单，不再退回到逐条 stat
    }
  }

  return [...folders, ...files]
    .sort((left, right) => right.bytes - left.bytes)
    .slice(0, USAGE_TOP_LIMIT);
};
