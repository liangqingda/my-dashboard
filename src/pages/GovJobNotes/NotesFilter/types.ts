import type { GovJobCategory, GovJobDue, GovJobKind } from '../types';

/** 筛选面板的入参：条件由页面持有并持久化，面板本身无状态 */
export type NotesFilterProps = {
  categories: GovJobCategory[];
  categoryKeys: string[];
  kinds: GovJobKind[];
  due: GovJobDue;
  keyword: string;
  onCategoryKeysChange: (keys: string[]) => void;
  onKindsChange: (kinds: GovJobKind[]) => void;
  onDueChange: (due: GovJobDue) => void;
  onKeywordChange: (keyword: string) => void;
  onReset: () => void;
};
