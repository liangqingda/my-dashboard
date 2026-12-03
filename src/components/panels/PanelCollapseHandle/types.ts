/**
 * 面板右边缘收起按钮的入参。
 */

export type PanelCollapseHandleProps = {
  /** 是否收起：收起时按钮贴住边缘显示成一条带箭头的窄轨 */
  collapsed: boolean;
  /**
   * 收起态热体贴哪一侧：归零的目录列贴左缘往内容里铺；留宽的图标轨贴右缘（内容侧边界）。
   * 默认 `left`。
   */
  collapsedSide?: 'left' | 'right';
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
