/**
 * 顶栏组件的 props。
 */

/** 顶栏入参 */
export type HeaderProps = {
  /** 移动端侧栏是否展开（只用于 `Burger` 的 `aria-expanded` / 开合态） */
  menuOpened: boolean;
  /** 桌面侧栏是否收起成图标轨：品牌图标跟着侧栏顶层图标在两档尺寸之间切换 */
  collapsed: boolean;
  /** 切换侧栏展开状态 */
  onToggleMenu: () => void;
};
