/** 技术笔记和语法讲解的列表设置。两页分别持有视图、分组与列表顺序偏好。 */

import type { StudyViewMode } from '../constants';
import type { StudyListSort } from '../types';

/** 列表设置弹层的入参 */
export type StudySettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 当前展示形态：表格 / 文件夹网格 */
  view: StudyViewMode;
  /** 切展示形态 */
  onViewChange: (view: StudyViewMode) => void;
  /** 是否按条目类型分组展示 */
  grouped: boolean;
  /** 开合分组显示 */
  onGroupedChange: (grouped: boolean) => void;
  /** 当前列表顺序：表头两列的方向 + 目录顺序 */
  listSort: StudyListSort;
  /** 切列表顺序 */
  onListSortChange: (listSort: StudyListSort) => void;
};
