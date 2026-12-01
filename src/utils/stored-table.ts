/**
 * 「id → 一条带保存时刻的记录」这类记忆的本地存储：Markdown 阅读位置、视频续播点共用一份实现。
 *
 * 一个键存成一个 JSON 对象，每条自带 `savedAt`：超过 `maxAgeMs` 没再被写入就作废，并从存储里
 * 删掉（读的时候顺手把筛过的结果写回，不靠后台定时器）；条数超过 `maxEntries` 时丢最久没更新的
 * 那条——对象的键顺序就是写入顺序，队首即最久没碰。
 *
 * 读写失败与 `@/utils/local-storage` 同一口径：存储不可用就当没记过，写不进去静默放弃，
 * 最坏结果只是回到「从顶部 / 从头开始」。
 */

import { readStoredRecord, writeStoredString } from '@/utils/local-storage';

/** 表里的一条：`savedAt` 是最后一次写入的时刻（毫秒），过期判定与淘汰顺序都看它 */
export type TimedEntry = { savedAt: number };

/** 造表的参数 */
export type StoredTableOptions<T extends TimedEntry> = {
  /** localStorage 键：应用级挂 `app:` 前缀，页面级走 `pageStorageKey`（见 `docs/shared-utils.md`） */
  storageKey: string;
  /** 最多同时记多少条：超了丢最久没更新的那条 */
  maxEntries: number;
  /** 多久没更新就作废并删掉 */
  maxAgeMs: number;
  /** 读回来的一条是否合法：被手工改坏、格式变了都直接丢，不让脏值参与恢复 */
  isValid: (value: unknown) => value is T;
};

/** 一张表：id 就是「哪一篇 / 哪一条」，过期与容量淘汰都在内部收好 */
export type StoredTable<T extends TimedEntry> = {
  /** 读某个 id 的记录；没记过、已过期都返回 `undefined` */
  read: (id: string) => T | undefined;
  /** 写某个 id 的记录：`savedAt` 由调用方给，写成功后这条挪到队尾 */
  write: (id: string, entry: T) => void;
  /** 删某个 id 的记录；「算不算记住」由调用方判，这里只管删 */
  delete: (id: string) => void;
};

/**
 * 造一张这样的表。每个存储键只造一张、模块级持有即可：
 * 表本身不缓存数据，每次读写都以存储里的最新值为准（与 `local-storage` 一致）。
 */
export const createStoredTable = <T extends TimedEntry>({
  isValid,
  maxAgeMs,
  maxEntries,
  storageKey,
}: StoredTableOptions<T>): StoredTable<T> => {
  /**
   * 读出整张表：脏条目与过期条目都筛掉，筛选时按原顺序重建，
   * 队首仍然是最久没更新的那条（淘汰只看这个顺序）。
   */
  const load = (): { dropped: boolean; table: Record<string, T> } => {
    const now = Date.now();
    const table: Record<string, T> = {};
    let dropped = false;

    for (const [id, value] of Object.entries(readStoredRecord(storageKey))) {
      if (!isValid(value)) {
        dropped = true;

        continue;
      }

      if (now - value.savedAt > maxAgeMs) {
        dropped = true;

        continue;
      }

      table[id] = value;
    }

    return { dropped, table };
  };

  const save = (table: Record<string, T>): void => {
    writeStoredString(storageKey, JSON.stringify(table));
  };

  /** 超上限时只留队尾这么多条（队首是最久没更新的，先丢它）；不改入参，返回要写回的新表 */
  const trim = (table: Record<string, T>): Record<string, T> => {
    const ids = Object.keys(table);

    if (ids.length <= maxEntries) {
      return table;
    }

    const kept: Record<string, T> = {};

    for (const id of ids.slice(ids.length - maxEntries)) {
      kept[id] = table[id];
    }

    return kept;
  };

  const read = (id: string): T | undefined => {
    const { dropped, table } = load();

    if (dropped) {
      save(table);
    }

    return table[id];
  };

  const write = (id: string, entry: T): void => {
    const { table } = load();
    const next: Record<string, T> = {};

    // 重建而非「删了再加」：同名的这一条自然落到队尾，下一次淘汰时它排在最后
    for (const [key, value] of Object.entries(table)) {
      if (key !== id) {
        next[key] = value;
      }
    }

    next[id] = entry;
    save(trim(next));
  };

  const remove = (id: string): void => {
    const { dropped, table } = load();

    if (!dropped && !Object.hasOwn(table, id)) {
      return;
    }

    const next: Record<string, T> = {};

    for (const [key, value] of Object.entries(table)) {
      if (key !== id) {
        next[key] = value;
      }
    }

    save(next);
  };

  return { delete: remove, read, write };
};
