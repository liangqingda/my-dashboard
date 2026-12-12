import type { GovJobColumn } from '../types';

/** 分列看板的入参 */
export type NotesBoardProps = {
  /** 看板各列（列序跟分类清单，列内沿用表格当前排序） */
  columns: GovJobColumn[];
  loading: boolean;
  /** 读取失败的原因；非 null 时不出「还没有笔记」的结论 */
  error: string | null;
  /** 是否有筛选条件生效（决定空态文案） */
  filtered: boolean;
  /** 点一条：按路径打开预览 */
  onOpen: (name: string) => void;
};
