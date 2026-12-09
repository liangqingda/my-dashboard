import type { ReactNode } from 'react';

/** 筛选图标按钮的入参：开合由调用方控制，弹层内容由调用方给 */
export type FilterButtonProps = {
  /** 是否有筛选条件生效；生效时图标用主色，提示也跟着变 */
  active: boolean;
  /** 弹层内容：筛什么、怎么筛都归调用方 */
  children: ReactNode;
  /** 开合变化 */
  onChange: (opened: boolean) => void;
  /** 弹层是否打开 */
  opened: boolean;
  /** tooltip 与 aria-label 的文案（如「筛选正文」「筛选笔记」），生效时会追加「（已生效）」 */
  label: string;
  /** 触发该按钮的快捷键（如 `S`）：tooltip 末尾追加键位；没有快捷键就不传 */
  shortcut?: string;
  /** 弹层宽度；内容里放日历这类宽控件时由调用方放宽 */
  width?: number;
  /**
   * 弹层最高到多少；设了就同时允许内部纵向滚动。分类越加越多的长面板用：
   * 一屏放不下时在弹层内部滚动，不顶出屏幕。
   */
  maxHeight?: number | string;
  /** 弹层层级：按钮在弹窗 header 里、外面还叠着层次更高的窗口时由调用方抬上去 */
  zIndex?: number;
};
