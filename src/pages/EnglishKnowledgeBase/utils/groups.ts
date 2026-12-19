/**
 * 按分类切段：表格分段与网格文件夹共用同一套分类顺序。
 *
 * 顺序跟分类下拉同一份口径：清单里未隐藏的分类在前，其余（清单没声明、
 * 或声明了隐藏）只要还有记录就补在后面、彼此按标题排——不能让任何一条记录
 * 因为分类没在清单里而消失。空分类不产生段。
 * 段内顺序沿用入参顺序（入参已按表头排序），这里不再二次排。
 */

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

  return [...declaredOrder, ...restOrder].flatMap((key) => {
    const rows = buckets.get(key);

    return rows === undefined
      ? []
      : [{ key, label: checklistCategoryLabel(labels, key), rows }];
  });
};
