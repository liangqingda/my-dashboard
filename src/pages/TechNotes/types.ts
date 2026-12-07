/**
 * 技术笔记模块的类型定义。
 * 数据来源为 learn-tech 仓库导出的索引（`dist/tech-notes.index.json`），
 * 正文按笔记路径按需取；字段口径归记录仓库的 `export_index.py`。
 */

import type { TechNotesIndex, TechRecord } from '@/utils/tech-notes';

/** 取数 hook 的返回 */
/** 技术笔记取数 hook 的返回（预留，当前页面直接消费 records / categories） */
export type UseTechNotesResult = {
  records: TechRecord[];
  categories: TechNotesIndex['categories'];
  /** 索引生成时间，缺失为空串 */
  generatedAt: string;
  loading: boolean;
  error: string | null;
  /** 手动刷新（显示 loading） */
  refresh: () => void;
  /** 静默刷新，供页面级刷新订阅 */
  reload: () => Promise<void>;
};
