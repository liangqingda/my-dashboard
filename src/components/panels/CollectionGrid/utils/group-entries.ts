/**
 * 条目按类型段归并：分组的依据由页面给（`entries[].group`），这里只做归并与段序。
 *
 * 条目段之间与文件页分组同一口径——按段内最新一条的更新时间倒序；段内顺序不动，
 * 沿用页面已经排好的顺序。空段不会产生。
 *
 * 文件夹段不在归并里（它没有 `entries[].group`）：由 `orderSections` 按页面的 `groupOrder`
 * 与条目段拼先后——默认文件夹段在最上，`entries-first` 时条目段全在前、文件夹段垫底。
 */

import type { ReactNode } from 'react';

import { newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';

import type {
  CollectionEntry,
  CollectionEntryGroup,
  CollectionGroupOrder,
} from '../types';

/** 一个类型段：段名取该段条目自带的 `group.label` */
export type CollectionEntrySection = {
  key: string;
  label: ReactNode;
  labelInteractive: boolean;
  entries: CollectionEntry[];
};

/** 条目没给类型段时的落位：不分组展示的页面本来不必给，真开了分组也照样有段可待 */
const OTHER_GROUP: CollectionEntryGroup = { key: 'other', label: '其它' };

export const groupCollectionEntries = (
  entries: readonly CollectionEntry[],
): CollectionEntrySection[] => {
  /** 键 → 段：同键的条目并进同一段，段名用第一条的 */
  const buckets = new Map<string, CollectionEntrySection>();

  for (const entry of entries) {
    const { key, label, labelInteractive = false } = entry.group ?? OTHER_GROUP;
    const section = buckets.get(key) ?? {
      entries: [],
      key,
      label,
      labelInteractive,
    };

    section.entries[section.entries.length] = entry;
    buckets.set(key, section);
  }

  return sortGroupsByRecency(
    [...buckets.values()],
    (section) => newestMsIn(section.entries, (entry) => entry.updatedMs ?? 0),
  );
};

/**
 * 两类段的先后：`folders-first` 时文件夹段在最上，`entries-first` 时条目段全在前、文件夹段垫底。
 * 文件夹为空（页面没给文件夹段）时只铺条目段，不补空段。
 */
export const orderSections = <Section,>(
  folderSection: Section | null,
  entrySections: readonly Section[],
  order: CollectionGroupOrder,
): Section[] => {
  if (folderSection === null) {
    return [...entrySections];
  }

  return order === 'entries-first'
    ? [...entrySections, folderSection]
    : [folderSection, ...entrySections];
};
