/**
 * 分组标题的 props。
 */

import type { ReactNode } from 'react';

/** 列表分组标题的入参 */
export type GroupHeaderProps = {
  /**
   * 分组名：一段文字（文件夹 / 应用 / 视频 / 图片 …），或一段只展示的节点
   * （程序坞页给「技术 > 笔记 > 文件夹链」那条路径，外观走 `PathTrail` 的 `label` 形态）。
   */
  label: ReactNode;
  /**
   * 段名里自带可点控件（程序坞页那条能跳转的路径）时为 `true`：整行不再是按钮，
   * 折叠只由左侧箭头那颗按钮承担——段内按钮 / 链接不能嵌进另一枚按钮里。
   */
  labelInteractive?: boolean;
  /** 这一组是否已收起 */
  collapsed: boolean;
  /** 点击整行切换展开 / 收起 */
  onToggle: () => void;
  /** 这一组的条数，画在段名后面（如「错题 (12)」）；不给就不显示 */
  count?: number;
};
