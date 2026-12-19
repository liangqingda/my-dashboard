/**
 * 网格视图的文件夹树：根 → 分类（科目）→ 条目。
 *
 * 文件夹顺序与列内顺序直接用看板那一份 `columns`，不另排一套：同一个科目在看板与网格里
 * 出现的位置、里面的先后顺序都对得上。空分类不产生文件夹——看板可以留一列「这一科还没记」，
 * 网格里一个只有名字的空文件夹只是噪音。
 */

import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';

import type { GovJobColumn, GovJobItem } from '../types';

export const buildGovJobGridTree = (
  columns: GovJobColumn[],
): CollectionNode<GovJobItem> => ({
  count: columns.reduce((total, column) => total + column.items.length, 0),
  entries: [],
  folders: columns
    .filter((column) => column.items.length > 0)
    .map((column) => ({
      count: column.items.length,
      entries: column.items,
      folders: [],
      key: column.key,
      label: column.name,
    })),
  key: 'root',
  label: '全部',
});
