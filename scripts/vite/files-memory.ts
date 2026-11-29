/**
 * 本机内存（RAM）的可用 / 总量：只服务于文件浏览页标题栏的「内存」指标。
 *
 * 总量取 `os.totalmem()`（与 `hw.memsize` 是同一份值，省一次子进程）。
 * 可用量按 `vm_stat` 的 Pages free + inactive + speculative × 页大小估算：
 * 只取 Pages free 会只剩几十 MB——macOS 会把空闲页拿去当缓存，看起来像内存已经吃满，
 * 不能直接展示；inactive 页可以随时回收，算进可用才接近「活动监视器」的口径。
 * `Pages purgeable` 是 inactive 的子集，不重复累加。
 *
 * 没有 `vm_stat` 的平台（Linux）退回 `os.freemem()`；读不到就返回 null，页面不显示这一条。
 */

import { execFile } from 'node:child_process';
import { freemem, totalmem } from 'node:os';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 本机内存：总字节与可用字节 */
export type MemorySpace = {
  /** 物理内存总量 */
  totalBytes: number;
  /** 可用（可重新分配）的内存 */
  freeBytes: number;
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

/** 可用量不该超过总量：读到的数偏大时按总量兜底 */
const clampToTotal = (freeBytes: number, totalBytes: number): number =>
  Math.min(Math.max(freeBytes, 0), totalBytes);

/** 读本机内存；总量读不到、或两条取数路径都失败时返回 null */
export const readMemorySpace = async (): Promise<MemorySpace | null> => {
  const totalBytes = totalmem();

  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    return null;
  }

  try {
    const { stdout } = await execFileAsync('vm_stat');
    const freeBytes = parseVmStatAvailableBytes(stdout);

    if (freeBytes !== null) {
      return { totalBytes, freeBytes: clampToTotal(freeBytes, totalBytes) };
    }
  } catch {
    // 没有 vm_stat 的平台走下面的 freemem 兜底
  }

  const freeBytes = freemem();

  return Number.isFinite(freeBytes)
    ? { totalBytes, freeBytes: clampToTotal(freeBytes, totalBytes) }
    : null;
};
