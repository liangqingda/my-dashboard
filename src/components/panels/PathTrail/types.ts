/** 路径条的一段：图标可选，末段（当前目录）不传点击 */

import type { ReactNode } from 'react';

/** 路径条上的一段 */
export type PathTrailItem = {
  /** 这一段的键：同一路径里唯一 */
  key: string;
  /** 段名 */
  label: string;
  /** 段前的图标（根那一层常用，如「家」「全部」） */
  icon?: ReactNode;
  /** 点回这一层；末段不传，只展示 */
  onClick?: () => void;
};

/** 路径条的入参 */
export type PathTrailProps = {
  /** 从根到当前的段序 */
  items: PathTrailItem[];
  /**
   * 形态：`nav`（默认）是能点回退的路径条，套一层 `nav`；`label` 只展示——当分组段头这类
   * 标题用，不套 `nav`、分段全用 span（外层已经是一枚折叠按钮，里面不能再嵌一条导航）。
   */
  variant?: 'nav' | 'label';
  /** 无障碍名称（导航形态用；`label` 形态的语义由外层标题承担） */
  ariaLabel?: string;
  /** 没有路径时的一句话（如「未选择目录」）；不传就整条不出现 */
  placeholder?: string;
};
