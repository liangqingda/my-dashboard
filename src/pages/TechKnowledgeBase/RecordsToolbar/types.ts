import type { StatusFilter } from '../constants';

/** 列表顶部筛选行的入参：筛选值，改动一律冒泡给页面 */
export type RecordsToolbarProps = {
  /** 状态筛选 */
  status: StatusFilter;
  /** 换状态筛选 */
  onStatusChange: (status: StatusFilter) => void;
  /** 分类下拉选项（清单里的分类 + 记录里出现过但未声明的键） */
  categoryOptions: Array<{ label: string; value: string }>;
  /** 当前分类；空串表示全部 */
  category: string;
  /** 换分类筛选 */
  onCategoryChange: (category: string) => void;
  /** 项目下拉选项 */
  projectOptions: Array<{ label: string; value: string }>;
  /** 当前项目；空串表示全部 */
  project: string;
  /** 换项目筛选 */
  onProjectChange: (project: string) => void;
  /** 关键词 */
  keyword: string;
  /** 换关键词（空串表示清空） */
  onKeywordChange: (keyword: string) => void;
};
