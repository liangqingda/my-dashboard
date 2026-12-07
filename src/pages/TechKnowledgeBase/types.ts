/**
 * 技术知识库模块的类型定义。
 * 数据来源为 learn-tech 仓库导出的索引（`dist/tech-notes.index.json`），
 * 由 Vite 中间件下发；字段口径归记录仓库的 `export_index.py`。
 */

import type { TechRecord } from '@/utils/tech-notes';

/** 分类项：键与中文标题都来自记录仓库的索引，本项目不维护第二份 */
export type TechCategory = {
  key: string;
  name: string;
  count: number;
};

/** 取数 hook 的返回 */
export type UseTechRecordsResult = {
  records: TechRecord[];
  categories: TechCategory[];
  loading: boolean;
  error: string | null;
  /** 手动刷新（显示 loading） */
  refresh: () => void;
  /** 静默刷新，供页面级刷新订阅 */
  reload: () => Promise<void>;
};
