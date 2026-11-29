/**
 * 面板右边缘拖动条的入参。
 */

import type { PanelResizeHandlers } from '@/hooks/usePanelResize';

export type PanelResizeHandleProps = {
  /** 是否收起：收起时面板宽度归零，拖动条贴住边缘显示成一条带箭头的窄轨 */
  collapsed: boolean;
  /** 拖动条的事件属性（由 `@/hooks/usePanelResize` 给，组件只负责铺上去） */
  handleProps: PanelResizeHandlers;
  /**
   * 窄屏 / 面板改成横带这类没有「拖窄」的场景整条隐藏。
   * 断点因调用方而异（弹窗目录列 ≤720px 变横带、主导航 < sm 变抽屉），所以由调用方判断。
   */
  hidden?: boolean;
  /** 这一列在界面里的称呼：aria-label 拼成「展开 / 收起 + 称呼」 */
  name: string;
};
