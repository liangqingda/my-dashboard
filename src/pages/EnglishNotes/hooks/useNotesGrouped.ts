/**
 * 分组显示：看板按分类成列、表格按分类切段，标熟归档的笔记自成一列 / 一段并固定最后。
 *
 * 只是一个记在 localStorage 里的开合偏好（默认关闭 = 改动前的平列 / 平铺）；
 * 「怎么分组、组按什么顺序排」是 `utils/notes.ts` 的事，这里不掺业务判定。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import type { UseNotesGroupedResult } from '../types';
import { GROUPED_STORAGE_KEY } from '../constants';

export const useNotesGrouped = (): UseNotesGroupedResult => {
  const [grouped, setGrouped] = useStoredState<boolean>(
    GROUPED_STORAGE_KEY,
    FLAG_CODEC,
  );

  return { grouped, setGrouped };
};
