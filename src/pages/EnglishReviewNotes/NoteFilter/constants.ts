import type { NoteFilterScopeOption } from './types';

/** 筛选面板上的四档：顺序即展示顺序，文案与筛选口径（见 `utils/filter-markdown`）对齐 */
export const SCOPE_OPTIONS: NoteFilterScopeOption[] = [
  {
    label: '全部内容',
    value: 'all',
  },
  {
    label: '只看讲解',
    value: 'explain',
  },
  {
    label: '只看习题',
    value: 'exercise',
  },
  {
    label: '只看错题',
    value: 'wrong',
  },
];

/** 下拉里只放档名 */
export const SCOPE_SELECT_DATA = SCOPE_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));
