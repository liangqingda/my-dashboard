/**
 * 技术知识库模块的类型定义。
 * 数据来源为 learn-tech 仓库导出的索引（`dist/tech-notes.index.json`），
 * 由 Vite 中间件下发；字段口径归记录仓库的 `export_index.py`。
 */

import type {
  TechNotesIndex,
  TechRecord,
  TechReviewAction,
} from '@/utils/tech-notes';

/** 记录状态：在学 / 已掌握 */
export type TechStatus = 'learning' | 'mastered';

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
  /** 一次复习动作成功后，用接口回包的最新索引替换列表 */
  applyIndex: (index: TechNotesIndex) => void;
};

/** 复习动作的入参：记录与动作都由页面交给 hook */
export type TechActOptions = {
  id: string;
  action: TechReviewAction;
};
