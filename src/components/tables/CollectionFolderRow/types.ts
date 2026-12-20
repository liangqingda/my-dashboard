/** 表格里的文件夹行入参 */

/** 文件夹行要的那几项：与网格文件夹瓦片同源（`CollectionNode` 的键 / 名称 / 计数） */
export type CollectionFolderRowFolder = {
  /** 这一层里唯一的键：点它进下一层 */
  key: string;
  /** 文件夹名 */
  label: string;
  /** 整棵子树的条目数 */
  count: number;
};

/** 文件夹行的入参 */
export type CollectionFolderRowProps = {
  folder: CollectionFolderRowFolder;
  /** 计数单位（「篇」「条」）：跟网格瓦片上的计数同一份口径 */
  countUnit: string;
  /** 当前表格的总列数（含名称列与操作列）：文件夹行把其余列并成一格，操作列不铺按钮 */
  columnCount: number;
  /** 点这一行进下一层 / 点文件夹名 */
  onOpen: (key: string) => void;
};
