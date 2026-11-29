/**
 * 可再生缓存：统一落 `~/Library/Caches/my-dashboard/`，不落 `os.tmpdir()`。
 *
 * temp 目录是「系统随时会扫掉」的。系统墙纸设过之后，macOS 只把**绝对路径**记进
 * `Index.plist`、不复制文件，temp 里的那张图被清掉，桌面就变黑 / 回默认。Caches 目录
 * 系统不清、也不进备份，路径稳定；代价是要自己收着体积：超过预算就按「最久没动过」
 * 删掉整个条目（不做时间过期——下过的墙纸留着比重新下 30 MB 划算）。
 */

import { readdir, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

/** 缓存根：给了子目录名就返回那条缓存的目录 */
export const cacheRoot = (...segments: string[]): string =>
  path.join(homedir(), 'Library', 'Caches', 'my-dashboard', ...segments);

/** 一条缓存：名字（子目录名）、占多少字节、最后被写 / 转的时间 */
export type CacheEntry = {
  name: string;
  bytes: number;
  usedAt: number;
};

/**
 * 挑要删的条目：按「最久没动过」从旧到新删，删到总量落在预算内为止。
 * 纯函数，不碰盘——单测直接喂数据。
 */
export const selectEvictions = (
  entries: readonly CacheEntry[],
  budgetBytes: number,
): string[] => {
  const evicted: string[] = [];
  let total = entries.reduce((sum, entry) => sum + entry.bytes, 0);

  for (const entry of [...entries].sort((a, b) => a.usedAt - b.usedAt)) {
    if (total <= budgetBytes) {
      break;
    }

    evicted.push(entry.name);
    total -= entry.bytes;
  }

  return evicted;
};

/** 一个目录占多少字节 + 里面最新的修改时间（文件也算，转出来的 jpg 比原来的 heic 新） */
const measure = async (target: string): Promise<CacheEntry | null> => {
  let info;

  try {
    info = await stat(target);
  } catch {
    return null;
  }

  if (!info.isDirectory()) {
    return {
      name: path.basename(target),
      bytes: info.size,
      usedAt: info.mtimeMs,
    };
  }

  let children;

  try {
    children = await readdir(target);
  } catch {
    return null;
  }

  const parts = await Promise.all(
    children.map((name) => measure(path.join(target, name))),
  );

  return {
    name: path.basename(target),
    bytes: parts.reduce((sum, part) => sum + (part?.bytes ?? 0), 0),
    usedAt: parts.reduce(
      (latest, part) => Math.max(latest, part?.usedAt ?? 0),
      info.mtimeMs,
    ),
  };
};

/**
 * 收一收容量：只留直接子目录（每条缓存一个），超过预算就把最旧的整条删掉。
 * 读不到目录（还没建）就当没事——缓存是锦上添花，不该让业务失败。
 */
export const pruneCache = async (
  dir: string,
  budgetBytes: number,
): Promise<void> => {
  let entries;

  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  const measured = (
    await Promise.all(
      entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => measure(path.join(dir, entry.name))),
    )
  ).filter((entry): entry is CacheEntry => entry !== null);

  await Promise.all(
    selectEvictions(measured, budgetBytes).map((name) =>
      rm(path.join(dir, name), { force: true, recursive: true }).catch(
        () => undefined,
      ),
    ),
  );
};
