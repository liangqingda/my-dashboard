/**
 * 面板右边缘收起按钮的入参。
 */

export type PanelCollapseHandleProps = {
  /** 是否收起：决定 `aria-expanded` 与「展开 / 收起」的称呼 */
  collapsed: boolean;
  /**
   * 收起后这一列还剩不剩宽度，决定收起态长什么样：
   * - `inset`（默认）：面板宽度归零，热区从边缘往内容里铺一条窄轨、露一个向右的箭头——
   *   不露箭头就找不到入口了；
   * - `edge`：面板收成仍占宽的图标轨，右边缘那条分界线还在，热区与展开态完全一致
   *   （隐形 11px 热区、hover 浮一条短竖线），不另画箭头。
   */
  collapsedStyle?: 'inset' | 'edge';
  /**
   * 窄屏 / 面板改成横带这类没有「收起」的场景整条隐藏。
   * 断点因调用方而异（弹窗目录列 ≤720px 变横带、主导航 < sm 变抽屉），所以由调用方判断。
   */
  hidden?: boolean;
  /** 这一列在界面里的称呼：aria-label 拼成「展开 / 收起 + 称呼」 */
  name: string;
  /** 点一下在展开 / 收起之间对切 */
  onToggle: () => void;
};
