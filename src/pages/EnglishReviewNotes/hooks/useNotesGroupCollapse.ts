/**
 * 英语笔记页的分组收起集合：按页存进 localStorage，网格与表格读同一份（在一处开合另一处跟着变）。
 *
 * 段键的全集按**全部笔记**算：某个组（Markdown / 已归档）的笔记全没了，就把它那份收起状态清掉；
 * 「文件夹」段（分类列）由 `groupUniverseOf` 统一带上。
 */

import { useMemo } from 'react';

import { groupUniverseOf } from '@/components/panels/CollectionGrid/utils/group-universe';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';

import { GROUP_COLLAPSE_STORAGE_KEY } from '../constants';
import type { NoteSummary } from '../types';
import { sectionOfNote } from '../utils/notes';

export const useNotesGroupCollapse = (notes: readonly NoteSummary[]) => {
  const universeKeys = useMemo(
    () => groupUniverseOf(notes, (note) => sectionOfNote(note).key),
    [notes],
  );

  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>({
    storageKey: GROUP_COLLAPSE_STORAGE_KEY,
    universeKeys,
  });

  return { collapsedGroups, groupKeyUniverse: universeKeys, toggleGroup };
};
