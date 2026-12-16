import type { Ref } from 'react';

import type { KnowledgeSort, KnowledgeSortKey, RecordSummary } from '../types';

/** 记录列表表格的入参：只负责展示与转发点击，过滤与取数在页面 / hook */
export type RecordsTableProps = {
  /** 当前要展示的记录，已按表头排序并截断 */
  records: RecordSummary[];
  /** 当前筛选条件下命中的总条数（截断前）：表头用它说明「20 / 137」 */
  totalCount: number;
  /** 分类键 → 中文标题 */
  categoryLabels: Map<string, string>;
  /** 当前排序状态（哪一列、什么方向） */
  sort: KnowledgeSort;
  /** 点击列标题：切到这一列，或同一列上反转方向 */
  onSort: (key: KnowledgeSortKey) => void;
  /** 点整行 / 标题：打开详情 */
  onOpen: (record: RecordSummary) => void;
  /** 点删除图标：交给页面弹确认框 */
  onDelete: (record: RecordSummary) => void;
  /** 滚动视口 ref：页面切筛选后要把列表拉回顶部 */
  viewportRef?: Ref<HTMLDivElement>;
};
