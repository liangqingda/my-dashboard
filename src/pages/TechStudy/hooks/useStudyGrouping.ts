/**
 * 分组显示的三个偏好：是否分组、按什么分组、按分类时是否再按目录层级细分。
 *
 * 都只是记在 localStorage 里的展示偏好（默认平铺 / 分类 / 细分打开）；
 * 「怎么切段、段按什么顺序排」是 `utils/groups.ts` 的事，这里不掺业务判定。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import {
  STUDY_GROUP_BASIS_CODEC,
  STUDY_GROUP_BASIS_STORAGE_KEY,
  STUDY_GROUP_NESTED_CODEC,
  STUDY_GROUP_NESTED_STORAGE_KEY,
  STUDY_GROUPED_STORAGE_KEY,
} from '../constants';
import type { StudyGroupBasis, UseStudyGroupingResult } from '../types';

export const useStudyGrouping = (): UseStudyGroupingResult => {
  const [grouped, setGrouped] = useStoredState<boolean>(
    STUDY_GROUPED_STORAGE_KEY,
    FLAG_CODEC,
  );
  const [basis, setBasis] = useStoredState<StudyGroupBasis>(
    STUDY_GROUP_BASIS_STORAGE_KEY,
    STUDY_GROUP_BASIS_CODEC,
  );
  const [nested, setNested] = useStoredState<boolean>(
    STUDY_GROUP_NESTED_STORAGE_KEY,
    STUDY_GROUP_NESTED_CODEC,
  );

  return { basis, grouped, nested, setBasis, setGrouped, setNested };
};
