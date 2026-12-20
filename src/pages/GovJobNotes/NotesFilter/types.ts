import type { GovJobCategory, GovJobDue } from '../types';

/** 筛选面板的入参：条件由页面持有（进地址栏），面板本身无状态 */
export type NotesFilterProps = {
  categories: GovJobCategory[];
  categoryKeys: string[];
  due: GovJobDue;
  keyword: string;
  onCategoryKeysChange: (keys: string[]) => void;
  onDueChange: (due: GovJobDue) => void;
  onKeywordChange: (keyword: string) => void;
  onReset: () => void;
};
