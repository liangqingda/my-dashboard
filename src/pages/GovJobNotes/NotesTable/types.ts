import type { GovJobRow, GovJobSort, GovJobSortKey } from '../types';

/** 表格平铺的入参 */
export type NotesTableProps = {
  /** 按当前排序排好的行 */
  rows: GovJobRow[];
  sort: GovJobSort;
  onSort: (key: GovJobSortKey) => void;
  loading: boolean;
  /** 是否有筛选条件生效（决定空态文案） */
  filtered: boolean;
  /** 点一行：按路径打开预览 */
  onOpen: (name: string) => void;
};
