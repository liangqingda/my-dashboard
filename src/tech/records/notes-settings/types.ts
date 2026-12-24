/** 列表设置按钮与弹层的入参：开合与形态都归页面，这里只排字段 */

import type { TechViewMode } from '../constants';

/** 列表设置弹层的入参 */
export type NotesSettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 当前展示形态：表格 / 文件夹网格 */
  view: TechViewMode;
  /** 切展示形态 */
  onViewChange: (view: TechViewMode) => void;
};
