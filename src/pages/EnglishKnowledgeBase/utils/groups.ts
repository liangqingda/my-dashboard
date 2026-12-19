/**
 * 按分类切段：表格分段与网格文件夹共用同一套分类顺序。
 *
 * 段的先后按「段里最新更新的一条」倒序，最近动过的分类排最前（与全站默认排序同一口径）；
 * 时间相同保持分类清单顺序，清单没声明（或声明了隐藏）的分类仍会补进来、不会被吞掉。
 * 空分类不产生段。段内顺序沿用入参顺序（入参已按表头排序），这里不再二次排。
 */

import { isoMs, newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';

import type { RecordCategory, RecordSummary } from '../types';

import { checklistCategoryLabel } from './records';

/** 一段：一个分类下的记录，`key` 就是分类键（空串表示未分类） */
export type RecordGroup = {
  /** 分类键，折叠状态按它记 */
  key: string;
  /** 段头文案 */
  label: string;
  /** 段内记录，顺序与入参一致 */
  rows: RecordSummary[];
};

export const groupRecordsByCategory = (
  records: RecordSummary[],
  categories: RecordCategory[],
  labels: Map<string, string>,
): RecordGroup[] => {
  const buckets = new Map<string, RecordSummary[]>();

  for (const record of records) {
    buckets.set(record.categoryKey, [
      ...(buckets.get(record.categoryKey) ?? []),
      record,
    ]);
  }

  const declaredOrder = categories
    .filter((category) => category.hidden !== true)
    .map((category) => category.key)
    .filter((key) => buckets.has(key));
  const restOrder = [...buckets.keys()]
    .filter((key) => !declaredOrder.includes(key))
    .toSorted((left, right) =>
      checklistCategoryLabel(labels, left).localeCompare(
        checklistCategoryLabel(labels, right),
        'zh-Hans-CN',
      ),
    );

  const groups = [...declaredOrder, ...restOrder].flatMap((key) => {
    const rows = buckets.get(key);

    return rows === undefined
      ? []
      : [{ key, label: checklistCategoryLabel(labels, key), rows }];
  });

  return sortGroupsByRecency(
    groups,
    (group) => newestMsIn(group.rows, (record) => isoMs(record.updatedAt)),
  );
};
