/**
 * 知识库列表的筛选条件（状态 + 分类 + 关键词）。
 *
 * 条件全部提现在地址栏 query（`status` / `category` / `q`）：刷新、复制链接、
 * 新标签页打开都回到同一份筛选，缺省条件不写参数。筛选本身是纯函数
 * （见 `utils/records`），这里只管读写 URL 与「没条件就不筛」。
 *
 * 分类清单是清单 + 记录里出现过的键合起来的，晚于首次渲染到达：URL 上残留的
 * 旧键按交集过滤，不会把列表筛成空；一个都没勾（`*`）是「筛成空列表」的合法条件。
 */

import { useCallback, useMemo } from 'react';

import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import { useUrlCategoryFilter } from '@/hooks/useUrlCategoryFilter';
import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import { CATEGORY_PARAM, KEYWORD_PARAM } from '@/utils/filter-query';
import { STRING_CODEC } from '@/utils/local-storage';

import {
  DEFAULT_STATUS_FILTER,
  STATUS_PARAM,
  STATUS_PARAM_CODEC,
} from '../constants';
import type { StatusFilter } from '../constants';
import type { RecordSummary } from '../types';
import { filterRecords, searchRecords } from '../utils/records';

/** 筛选条件、命中结果与改写动作：页面只把状态接到面板与列表上 */
export type UseRecordsFilterResult = {
  /** 当前状态筛选（「全部」为缺省档） */
  status: StatusFilter;
  /** 已勾分类键；缺参数时就是整份清单 */
  categoryKeys: string[];
  /** 当前关键词；空串表示不按关键词筛 */
  keyword: string;
  /** 分类勾选是否真的收窄了结果：勾满不亮，一个没勾（会筛空）亮 */
  categoriesFiltered: boolean;
  /** 是否有条件生效（决定 header 筛选图标的高亮与空结果文案） */
  active: boolean;
  /** 当前筛选结果：先关键词，再状态与分类，始终作用于全库 */
  filteredRecords: RecordSummary[];
  /** 换状态筛选 */
  setStatus: (status: StatusFilter) => void;
  /** 换一批已选分类 */
  setCategoryKeys: (keys: readonly string[]) => void;
  /** 改关键词 */
  setKeyword: (keyword: string) => void;
  /** 清空条件：回到「全部状态 + 全部分类 + 无关键词」 */
  reset: () => void;
};

export const useRecordsFilter = (
  records: RecordSummary[],
  categoryLabels: Map<string, string>,
  allCategoryKeys: string[],
): UseRecordsFilterResult => {
  const [status, setStatus] = useUrlFilterParam<StatusFilter>(
    STATUS_PARAM,
    STATUS_PARAM_CODEC,
  );
  const [keyword, setKeyword] = useUrlFilterParam(KEYWORD_PARAM, STRING_CODEC);
  const { keys: categoryKeys, setKeys: setCategoryKeys } =
    useUrlCategoryFilter(CATEGORY_PARAM, allCategoryKeys);

  /** 分类勾选是否真的收窄：勾满不算条件，一个没勾也算条件（会筛成空列表） */
  const categoriesFiltered = useMemo(
    () => isCheckSelectionNarrowed(allCategoryKeys, categoryKeys),
    [allCategoryKeys, categoryKeys],
  );

  /** 有没有筛选条件生效：状态不在默认档 / 分类收窄 / 关键词非空，任一成立即点亮筛选图标 */
  const active =
    status !== DEFAULT_STATUS_FILTER ||
    categoriesFiltered ||
    keyword.trim() !== '';

  /** 关键词命中的记录：标题 / 分类标题 / 记录 ID 任一处包含即命中 */
  const filteredRecords = useMemo(
    () =>
      filterRecords(
        searchRecords(records, keyword, categoryLabels),
        status,
        categoryKeys,
      ),
    [categoryKeys, categoryLabels, keyword, records, status],
  );

  const reset = useCallback(() => {
    setStatus(DEFAULT_STATUS_FILTER);
    setCategoryKeys(allCategoryKeys);
    setKeyword('');
  }, [allCategoryKeys, setCategoryKeys, setKeyword, setStatus]);

  return {
    active,
    categoriesFiltered,
    categoryKeys,
    filteredRecords,
    keyword,
    reset,
    setCategoryKeys,
    setKeyword,
    setStatus,
    status,
  };
};
