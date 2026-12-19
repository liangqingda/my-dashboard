/**
 * 分组显示的偏好：只有「是否分组」。
 *
 * 分组后固定按分类切一级段、再按 `study/<分类>/<目录>/…` 的层级往下分段，
 * 不给依据开关——分类与层级都由目录本身表达，多一个档位只是让人多选一次。
 * 这里只负责持久化这个开关；「怎么切段、段按什么顺序排」是 `utils/groups.ts` 的事。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import { STUDY_GROUPED_STORAGE_KEY } from '../constants';
import type { UseStudyGroupingResult } from '../types';

export const useStudyGrouping = (): UseStudyGroupingResult => {
  const [grouped, setGrouped] = useStoredState<boolean>(
    STUDY_GROUPED_STORAGE_KEY,
    FLAG_CODEC,
  );

  return { grouped, setGrouped };
};
