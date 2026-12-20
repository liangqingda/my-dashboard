import type { CollectionFolderRowFolder } from '@/components/tables/CollectionFolderRow/types';

import type { GovJobRow, GovJobSort, GovJobSortKey } from '../types';

/** 表格平铺的入参 */
export type NotesTableProps = {
  /** 当前这一层按当前排序排好的行 */
  rows: GovJobRow[];
  /** 当前这一层的文件夹（分类）：排在条目行之前，点开进下一层 */
  folders: CollectionFolderRowFolder[];
  /** 文件夹计数单位：与网格文件夹瓦片上的「N 条」同一份 */
  countUnit: string;
  /** 点文件夹行：进下一层 */
  onOpenFolder: (key: string) => void;
  sort: GovJobSort;
  onSort: (key: GovJobSortKey) => void;
  loading: boolean;
  /** 是否有筛选条件生效（决定空态文案） */
  filtered: boolean;
  /** 点一行：按路径打开预览 */
  onOpen: (name: string) => void;
};
