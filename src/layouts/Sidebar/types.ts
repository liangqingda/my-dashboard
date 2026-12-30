/**
 * 侧栏导航的类型与 props。
 */

import type { IconServer } from '@tabler/icons-react';

/** 一条可点击的菜单导航项（`check-structure.mjs` 从 index.tsx 读取 `to` 推断页面） */
export type NavLinkItem = {
  /** 稳定标识 */
  key: string;
  /** 菜单文字 */
  label: string;
  /** 路由路径 */
  to: string;
  /** 图标组件 */
  icon: typeof IconServer;
  /**
   * 固定到侧栏底部：这类入口不跟主列表一起滚，压在底部分割线下面（程序坞页这类「工具」入口）。
   * 写在 `NAV_ITEMS` 里是为了照常纳入菜单页校验，渲染时按这一位分到下面那条固定区。
   */
  pinned?: boolean;
};

/**
 * 一个可展开的菜单分组：自身**不跳转**（没有 `to`），只把子页面收在同一入口下；
 * 点击父项的落点取第一个子项的 `to`。菜单页校验只认子项的 `to`，
 * 分组的 `to` 会被误判成解析不到的页面，所以不要加。
 */
export type NavGroupItem = {
  /** 稳定标识 */
  key: string;
  /** 分组文字 */
  label: string;
  /** 图标组件 */
  icon: typeof IconServer;
  /** 分组下的菜单项 */
  children: NavLinkItem[];
};

/** 侧栏的一项：要么直接是链接，要么是可展开分组 */
export type NavItem = NavLinkItem | NavGroupItem;

/** 侧栏入参 */
export type SidebarProps = {
  /** 是否收起：收起后收成窄轨，条目纵向排图标 + 标题，子项收进 hover 浮层 */
  collapsed: boolean;
  /**
   * 悬停浮层是否启用：窄轨里分组 hover 浮出父项一行连同子项；
   * 叶子项标题在轨内已可见，不浮出自身。
   */
  flyout: boolean;
  /** 点击导航项后收起侧栏 */
  onNavigate: () => void;
};
