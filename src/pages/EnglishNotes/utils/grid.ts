/**
 * 网格视图的文件夹树：根 → 分类（分组显示时「已归档」自成一格）→ 笔记。
 *
 * 列序与列内顺序直接用看板那一份 `visibleColumns`，不另排一套：同一个分类在看板与网格里
 * 出现的位置、里面的先后顺序都对得上——列按「列里最新一篇」倒序，最近动过的分类排最前。空分类不产生文件夹——看板可以留一列「这里还没有笔记」，
 * 网格里一个只有名字的空文件夹只是噪音。
 */

import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';

import type { NoteColumn, NoteSummary } from '../types';

export const buildEnglishGridTree = (
  columns: NoteColumn[],
): CollectionNode<NoteSummary> => ({
  count: columns.reduce((total, column) => total + column.notes.length, 0),
  entries: [],
  folders: columns
    .filter((column) => column.notes.length > 0)
    .map((column) => ({
      count: column.notes.length,
      entries: column.notes,
      folders: [],
      key: column.key,
      label: column.label,
    })),
  key: 'root',
  label: '全部',
});
