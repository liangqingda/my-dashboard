/**
 * 本机内存的一组指标：可用 / 总量、压缩页占用、交换空间。只服务于文件浏览页标题栏。
 *
 * 总量取 `os.totalmem()`（与 `hw.memsize` 是同一份值，省一次子进程）。
 * 可用量按 `vm_stat` 的 Pages free + inactive + speculative × 页大小估算：
 * 只取 Pages free 会只剩几十 MB——macOS 会把空闲页拿去当缓存，看起来像内存已经吃满，
 * 不能直接展示；inactive 页可以随时回收，算进可用才接近「活动监视器」的口径。
 * `Pages purgeable` 是 inactive 的子集，不重复累加。
 *
 * 同一份 `vm_stat` 里再取 `Pages occupied by compressor` 算压缩页，交换空间取
 * `sysctl -n vm.swapusage` 的 total / used。这两项都不是「内存」本身：压缩页仍留在 RAM 里，
 * 交换页才落到 SSD 上——口径见 `src/pages/Files/README.md` 的「标题栏指标」。
 *
 * 没有 `vm_stat` 的平台（Linux）退回 `os.freemem()`，压缩页与交换记为 null；
 * 总量读不到时返回 null，页面不显示这一组指标。
 */

import { execFile } from 'node:child_process';
import { freemem, totalmem } from 'node:os';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 交换空间：总量与已用 */
export type SwapUsage = {
  /** 交换空间总量 */
  totalBytes: number;
  /** 已写入交换的字节 */
  usedBytes: number;
};

/** 本机内存：总量与可用量恒有，压缩页 / 交换读不到时为 null */
export type MemorySpace = {
  /** 物理内存总量 */
  totalBytes: number;
  /** 可用（可重新分配）的内存 */
  freeBytes: number;
  /** 压缩页占用：仍在 RAM 里，只是被压小 */
  compressedBytes: number | null;
  /** 交换空间总量：落在 SSD 上的 swapfile */
  swapTotalBytes: number | null;
  /** 交换空间已用 */
  swapUsedBytes: number | null;
};

/** 从 vm_stat 首页取页大小：Apple Silicon 16384、Intel 4096，输出里写了就照抄 */
export const parseVmStatPageSize = (stdout: string): number | null => {
  const match = /page size of (\d+) bytes/u.exec(stdout);
  const pageSize = match === null ? Number.NaN : Number(match[1]);

  return Number.isFinite(pageSize) && pageSize > 0 ? pageSize : null;
};

/** 取 vm_stat 某一项的页数：行形如 `Pages free: 7790.`，按行首标签匹配 */
const pagesOf = (stdout: string, label: string): number | null => {
  const match = new RegExp(`^${label}:\\s+(\\d+)\\.`, 'mu').exec(stdout);
  const pages = match === null ? Number.NaN : Number(match[1]);

  return Number.isFinite(pages) ? pages : null;
};

/** 解析 vm_stat：可用页 = free + inactive + speculative */
export const parseVmStatAvailableBytes = (stdout: string): number | null => {
  const pageSize = parseVmStatPageSize(stdout);
  const free = pagesOf(stdout, 'Pages free');
  const inactive = pagesOf(stdout, 'Pages inactive');
  const speculative = pagesOf(stdout, 'Pages speculative');

  if (
    pageSize === null ||
    free === null ||
    inactive === null ||
    speculative === null
  ) {
    return null;
  }

  return (free + inactive + speculative) * pageSize;
};

/**
 * 压缩页占用 = `Pages occupied by compressor` × 页大小。
 * 不要用 `Pages stored in compressor`：那是压缩页里装的原页数，比实际占内存的数量大。
 */
export const parseVmStatCompressedBytes = (stdout: string): number | null => {
  const pageSize = parseVmStatPageSize(stdout);
  const pages = pagesOf(stdout, 'Pages occupied by compressor');

  return pageSize === null || pages === null ? null : pages * pageSize;
};

/** `total = 4096.00M  used = 3020.75M  free = 1075.25M (encrypted)` 里的一项，按 M / G 换算 */
const swapBytesOf = (stdout: string, field: 'total' | 'used'): number | null => {
  const match = new RegExp(`${field}\\s*=\\s*([0-9.]+)\\s*([MG])`, 'u').exec(
    stdout,
  );

  if (match === null) {
    return null;
  }

  const amount = Number(match[1]);
  const bytesPerUnit = match[2] === 'G' ? 1024 ** 3 : 1024 ** 2;

  return Number.isFinite(amount) ? amount * bytesPerUnit : null;
};

/** 解析 `sysctl -n vm.swapusage`：总量为 0（没启用交换）或字段缺失时返回 null */
export const parseSwapUsage = (stdout: string): SwapUsage | null => {
  const totalBytes = swapBytesOf(stdout, 'total');
  const used = swapBytesOf(stdout, 'used');

  if (totalBytes === null || used === null || totalBytes <= 0) {
    return null;
  }

  return { totalBytes, usedBytes: Math.min(Math.max(used, 0), totalBytes) };
};

/** 可用量不该超过总量：读到的数偏大时按总量兜底 */
const clampToTotal = (bytes: number, totalBytes: number): number =>
  Math.min(Math.max(bytes, 0), totalBytes);

/** 一次 vm_stat：可用字节与压缩页，任一读不到单独为 null */
const readVmStat = async (): Promise<{
  compressedBytes: number | null;
  freeBytes: number | null;
}> => {
  try {
    const { stdout } = await execFileAsync('vm_stat');

    return {
      compressedBytes: parseVmStatCompressedBytes(stdout),
      freeBytes: parseVmStatAvailableBytes(stdout),
    };
  } catch {
    return { compressedBytes: null, freeBytes: null };
  }
};

/** 交换空间；非 macOS（没有这个 sysctl 项）按读不到处理 */
const readSwapUsage = async (): Promise<SwapUsage | null> => {
  try {
    const { stdout } = await execFileAsync('sysctl', ['-n', 'vm.swapusage']);

    return parseSwapUsage(stdout);
  } catch {
    return null;
  }
};

/** 读本机内存；总量读不到、或 vm_stat 与 freemem 都失败时返回 null */
export const readMemorySpace = async (): Promise<MemorySpace | null> => {
  const totalBytes = totalmem();

  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    return null;
  }

  const [vmStat, swap] = await Promise.all([readVmStat(), readSwapUsage()]);
  const fallbackFree = freemem();

  /** vm_stat 读不出可用页时退回 freemem 口径（Linux 也走这里） */
  const freeBytes =
    vmStat.freeBytes ??
    (Number.isFinite(fallbackFree) ? fallbackFree : null);

  if (freeBytes === null) {
    return null;
  }

  return {
    compressedBytes:
      vmStat.compressedBytes === null
        ? null
        : clampToTotal(vmStat.compressedBytes, totalBytes),
    freeBytes: clampToTotal(freeBytes, totalBytes),
    swapTotalBytes: swap?.totalBytes ?? null,
    swapUsedBytes: swap?.usedBytes ?? null,
    totalBytes,
  };
};
