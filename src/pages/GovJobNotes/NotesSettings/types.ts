/** 公考列表设置按钮与弹层的入参：开合、形态与网格分组都归页面，这里只排字段 */

import type { GovJobViewMode } from '../constants';

/** 列表设置弹层的入参 */
export type NotesSettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 当前展示形态：看板 / 表格 / 网格 */
  view: GovJobViewMode;
  /** 切展示形态 */
  onViewChange: (view: GovJobViewMode) => void;
  /** 网格是否按条目类型分组成段 */
  grouped: boolean;
  /** 改网格的分组展示 */
  onGroupedChange: (grouped: boolean) => void;
};
