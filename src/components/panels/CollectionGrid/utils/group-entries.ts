/**
 * 条目按类型段归并：分组的依据由页面给（`entries[].group`），这里只做归并与段序。
 *
 * 段序：`pinnedKeys` 列出的段恒排最前（按清单先后），其余段与文件页分组同一口径——
 * 按段内最新一条的更新时间倒序；段内顺序不动，沿用页面已经排好的顺序。空段不会产生。
 */

import { newestMsIn, sortGroupsWithPinned } from '@/utils/group-recency';

import type { CollectionEntry } from '../types';

/** 一个类型段：段名取该段条目自带的 `group.label` */
export type CollectionEntrySection = {
  key: string;
  label: string;
  entries: CollectionEntry[];
};

export const groupCollectionEntries = (
  entries: readonly CollectionEntry[],
  pinnedKeys: readonly string[] = [],
): CollectionEntrySection[] => {
  /** 键 → 段：同键的条目并进同一段，段名用第一条的 */
  const buckets = new Map<string, CollectionEntrySection>();

  for (const entry of entries) {
    const { key, label } = entry.group;
    const section = buckets.get(key) ?? { entries: [], key, label };

    section.entries[section.entries.length] = entry;
    buckets.set(key, section);
  }

  return sortGroupsWithPinned(
    [...buckets.values()],
    (section) => newestMsIn(section.entries, (entry) => entry.updatedMs ?? 0),
    (section) => section.key,
    pinnedKeys,
  );
};
