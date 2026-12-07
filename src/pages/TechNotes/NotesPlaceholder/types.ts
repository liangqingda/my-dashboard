/** 列表占位的入参 */
export type NotesPlaceholderProps = {
  /** 是否有筛选条件生效 */
  filtered: boolean;
  /** 读取失败原因；null 表示没有失败 */
  error: string | null;
  /** 首次读取还在进行 */
  loading: boolean;
  /** 列表全部条目数（不含筛选） */
  total: number;
};
