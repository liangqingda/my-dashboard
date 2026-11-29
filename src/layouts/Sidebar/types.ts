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
};

/**
 * 一个可展开的菜单分组：自身**不跳转**（没有 `to`），只把子页面收在同一入口下。
 * 菜单页校验只认子项的 `to`，分组的 `to` 会被误判成解析不到的页面，所以不要加。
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
  /** 是否收起：宽度已归零，内容淡出并隐藏，避免收窄途中文字溢到正文上 */
  collapsed: boolean;
  /** 点击导航项后收起侧栏 */
  onNavigate: () => void;
};
