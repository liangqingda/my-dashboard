import type { Ref } from 'react';

import type { TechRecord, TechReviewAction } from '@/utils/tech-notes';

/** 记录列表表格的入参：只负责展示与转发点击，过滤与取数在页面 / hook */
export type RecordsTableProps = {
  /** 当前要展示的记录 */
  records: TechRecord[];
  /** 分类键 → 中文标题 */
  categoryLabels: Map<string, string>;
  /** 点整行 / 标题：打开详情 */
  onOpen: (record: TechRecord) => void;
  /** 点复习动作图标：交给页面发起写请求 */
  onAct: (record: TechRecord, action: TechReviewAction) => void;
  /** 本次动作进行中的记录 ID；按钮置灰 */
  busyId: string;
  /** 是否允许写：纯静态托管下不渲染操作列 */
  canWrite: boolean;
  /** 滚动视口 ref：页面切筛选后要把列表拉回顶部 */
  viewportRef?: Ref<HTMLDivElement>;
};
