/** 列表设置按钮与弹层的入参：开合与偏好都归页面，这里只排字段 */

/** 列表设置弹层的入参 */
export type NotesSettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 是否按分类分组展示（已掌握固定最后） */
  grouped: boolean;
  /** 开合分组显示 */
  onGroupedChange: (grouped: boolean) => void;
};
