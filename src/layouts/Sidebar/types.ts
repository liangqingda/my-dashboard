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
  /** 是否收起：收起后收成只露图标的窄轨，文字与子项隐藏 */
  collapsed: boolean;
  /** 悬停浮层是否展开：窄轨上的全量导航临时铺出来、浮在内容之上 */
  floating: boolean;
  /**
   * 单项悬停浮层是否启用：整栏悬停展开关闭时，轨道单项 hover 浮出自身；
   * 有子级的分组连同子项一起列出。整栏悬停展开时不开，避免两层浮层叠在一起。
   */
  flyout: boolean;
  /** 点击导航项后收起侧栏 */
  onNavigate: () => void;
  /** 点顶部动作条在展开 / 收起之间对切 */
  onToggle: () => void;
};
