import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';

import type { StatusFilter } from '../constants';

/** 筛选面板的入参：筛选值与改动一律冒泡给页面，面板本身无状态 */
export type RecordsFilterProps = {
  /** 状态筛选 */
  status: StatusFilter;
  /** 换状态筛选 */
  onStatusChange: (status: StatusFilter) => void;
  /** 分类多选清单条目（含未分类占位，口径见 `utils/records.ts`） */
  categoryEntries: CheckListEntry<string>[];
  /** 已勾分类键（清单占位口径） */
  categoryKeys: string[];
  /** 换分类勾选集合 */
  onCategoryKeysChange: (keys: string[]) => void;
  /** 关键词 */
  keyword: string;
  /** 换关键词（空串表示清空） */
  onKeywordChange: (keyword: string) => void;
  /** 重置：回到默认状态 + 全部分类 + 无关键词 */
  onReset: () => void;
};
