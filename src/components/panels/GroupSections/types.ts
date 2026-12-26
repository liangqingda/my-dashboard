/**
 * 分组段列表的入参：段名与条数交给 `GroupHeader` 画，段体是调用方自己的节点。
 * 收起集合与切换动作由调用方持有（同页面的表格分段共用一份时也不打架）。
 */

import type { ReactNode } from 'react';

/** 一个分组段 */
export type GroupSectionItem<Key extends string> = {
  /** 段键：同一列表内唯一，收起集合按它记 */
  key: Key;
  /** 段名：文字（文件夹 / 笔记 / 错题 …），或一段分段路径（程序坞页给，段可点跳转） */
  label: ReactNode;
  /**
   * 段名里自带可点控件（程序坞页那条路径）：段头改成「左侧箭头 + 段名」，
   * 折叠只由箭头承担，点击段名不折叠。
   */
  labelInteractive?: boolean;
  /** 这一段的条数，画成段名后的 `(n)`；不给就不显示 */
  count?: number;
  /** 段体：调用方自己的排布（网格列宽、行距），外壳只管折叠、裁剪与分割线 */
  content: ReactNode;
};

/** 分组段列表的入参 */
export type GroupSectionsProps<Key extends string> = {
  /** 要铺的段：顺序就是渲染顺序，空段由调用方先剔掉 */
  groups: readonly GroupSectionItem<Key>[];
  /** 已收起的段键集合 */
  collapsedGroups: ReadonlySet<Key>;
  /** 切换某一段的展开 / 收起 */
  onToggleGroup: (key: Key) => void;
};
