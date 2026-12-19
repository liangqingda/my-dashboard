/**
 * 网格视图的文件夹树：根 → 分类 → 记录。
 *
 * 分类顺序与表格分段共用 `groupRecordsByCategory` 一份实现（按分类里最新一条的更新时间倒序，
 * 清单外的分类照常参与、时间相同再按清单顺序；空分类不产生文件夹），网格里文件名直接取段头文案。
 */

import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';

import type { RecordCategory, RecordSummary } from '../types';

import { groupRecordsByCategory } from './groups';

export const buildKnowledgeGridTree = (
  records: RecordSummary[],
  categories: RecordCategory[],
  labels: Map<string, string>,
): CollectionNode<RecordSummary> => ({
  count: records.length,
  entries: [],
  folders: groupRecordsByCategory(records, categories, labels).map((group) => ({
    count: group.rows.length,
    entries: group.rows,
    folders: [],
    key: group.key,
    label: group.label,
  })),
  key: 'root',
  label: '全部',
});
