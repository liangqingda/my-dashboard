import type { Ref } from 'react';

import type { TechRecord } from '@/utils/tech-notes';

/** 笔记列表表格的入参：只负责展示与转发点击，过滤与取数在页面 / hook */
export type NotesTableProps = {
  /** 当前要展示的笔记摘要 */
  rows: TechRecord[];
  /** 分类键 → 中文标题 */
  categoryLabels: Map<string, string>;
  /** 计数文案：筛选命中数与总数 */
  countText: string;
  /** 点整行 / 文件名：打开预览 */
  onOpen: (record: TechRecord) => void;
  /** 首次读取还在进行：首屏计数未出前不报 0 */
  loading: boolean;
  /** 是否有筛选条件生效：空态文案据此区分「库是空的」与「筛掉了」 */
  filtered: boolean;
  /** 滚动视口 ref */
  viewportRef?: Ref<HTMLDivElement>;
};
