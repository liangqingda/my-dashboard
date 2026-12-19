/** 知识库列表设置按钮与弹层的入参：开合与形态都归页面，这里只排字段 */

import type { KnowledgeViewMode } from '../constants';

/** 列表设置弹层的入参 */
export type RecordsSettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 当前展示形态：文件夹网格 / 表格 */
  view: KnowledgeViewMode;
  /** 切展示形态 */
  onViewChange: (view: KnowledgeViewMode) => void;
  /** 表格是否按分类分组 */
  grouped: boolean;
  /** 开合分组展示 */
  onGroupedChange: (grouped: boolean) => void;
};
