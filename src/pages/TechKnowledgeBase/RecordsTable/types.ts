import type { Ref } from 'react';

import type { TechRecord } from '@/utils/tech-notes';

/** 记录列表表格的入参：只负责展示与转发点击，过滤与取数在页面 / hook */
export type RecordsTableProps = {
  /** 当前要展示的记录，已按添加时间倒序并截断 */
  records: TechRecord[];
  /** 当前筛选条件下命中的总条数（截断前）：表头用它说明「20 / 137」 */
  totalCount: number;
  /** 分类键 → 中文标题 */
  categoryLabels: Map<string, string>;
  /** 点整行 / 标题：打开详情 */
  onOpen: (record: TechRecord) => void;
  /** 滚动视口 ref：页面切筛选后要把列表拉回顶部 */
  viewportRef?: Ref<HTMLDivElement>;
};
