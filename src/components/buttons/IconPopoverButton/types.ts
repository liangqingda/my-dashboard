import type { ReactNode } from 'react';
import type { PopoverProps } from '@mantine/core';

import type {
  FreeIconActionSize,
  FreeIconActionTone,
} from '@/components/buttons/FreeIconAction/types';

/**
 * 带弹层的图标按钮的入参：开合由调用方控制，弹层内容由调用方给，
 * 这里只负责按钮外观、就近弹层与「生效」高亮。
 */
export type IconPopoverButtonProps = {
  /** 按钮里的图标（尺寸按同排图标由调用方给） */
  icon: ReactNode;
  /** aria-label 与默认 tooltip 文案（如「筛选正文」「调节正文字号」） */
  label: string;
  /**
   * 触发按钮的尺寸档，默认 `sm`（页面标题栏与表格操作列那一档）。
   * 全局顶栏这类与页面图标按钮不同档的位置由调用方给数字。
   */
  size?: FreeIconActionSize;
  /** 触发按钮的语气，默认 `normal`；`active` 为真时固定用 `accent` */
  tone?: FreeIconActionTone;
  /** 覆盖 tooltip 文案：需要把当前状态写进提示时传（如「正文字号（+2px）」） */
  hint?: string;
  /** 触发该按钮的快捷键（如 `S`）：tooltip 文案末尾追加「（键位）」；没有快捷键就不传 */
  shortcut?: string;
  /** 是否有条件生效：为真时图标常态用主色；没传 hint 时 tooltip 追加「（已生效）」 */
  active?: boolean;
  /** 弹层是否打开 */
  opened: boolean;
  /** 禁用触发按钮；弹层自然不会打开 */
  disabled?: boolean;
  /** 开合变化（点图标、点弹层外面、按 Esc 都会走到这里） */
  onChange: (opened: boolean) => void;
  /** 弹层宽度；内容里放日历这类宽控件时由调用方放宽 */
  width?: number | string;
  /** 弹层与触发按钮的间距（px），默认 8；想贴得更近的面板传 4 */
  offset?: number;
  /**
   * 弹层相对按钮的位置，默认 `bottom-end`（下方靠右）。
   * 触发按钮贴着屏幕下沿（如视频控制栏）时传 `top`，弹层改开在按钮上方。
   */
  position?: PopoverProps['position'];
  /**
   * 弹层四周内边距（px），默认 12。
   * 内容自带行内留白的面板（如整列可点的菜单）收紧到 6，避免留白叠成一大圈。
   */
  padding?: number;
  /**
   * 弹层最高到多少；设了就同时允许内部纵向滚动。
   * 给设置这类「分组越加越多」的长面板用：小屏上一屏放不下时滚动，而不是顶出屏幕。
   * 弹层走 portal，百分比会对到视口而不是弹窗，需要按弹窗高度封顶时用 dvh / vh 单位。
   */
  maxHeight?: number | string;
  /** 弹层内容 */
  children: ReactNode;
  /** tip 固定深底浅字、不随主题反转：压在媒体画面上的提示用 */
  tipDark?: boolean;
  /**
   * 弹层层级：弹层走 portal、默认与普通下拉一致；放进更高的浮层里（如全屏弹窗的 header）时
   * 由调用方往上抬，别被那层浮层的遮罩压住。
   */
  zIndex?: number;
};
