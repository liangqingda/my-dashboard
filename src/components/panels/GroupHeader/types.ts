/**
 * 分组标题的 props。
 */

/** 列表分组标题的入参 */
export type GroupHeaderProps = {
  /** 分组名（文件夹 / 应用 / 视频 / 图片 …） */
  label: string;
  /** 这一组是否已收起 */
  collapsed: boolean;
  /** 点击整行切换展开 / 收起 */
  onToggle: () => void;
  /** 这一组的条数，画在段名后面（如「错题 (12)」）；不给就不显示 */
  count?: number;
};
