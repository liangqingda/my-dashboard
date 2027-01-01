/**
 * 侧栏菜单的派生判据：分组与链接的区分、按路由反查归属。
 * 数据在 `constants.ts`，这里只读它，不另存一份菜单。
 */

import type { NavGroupItem, NavItem, NavLinkItem } from './types';
import { NAV_ITEMS } from './constants';

/** 分组与链接共用一个数组类型，渲染时靠 `children` 区分 */
export const isGroup = (item: NavItem): item is NavGroupItem => 'children' in item;

/** 一个路由在菜单里的位置：所属顶层分组（顶层页面没有）与命中的页面入口 */
export type NavLocation = {
  /** 所属顶层分组；顶层页面自己就是根，给 `null` */
  group: NavGroupItem | null;
  /** 命中的页面入口 */
  page: NavLinkItem;
};

/**
 * 按路由找菜单位置：只认与菜单 `to` 完全相等的一级 / 二级路径。
 * 页面把子级目录写进 query（如 `?d=…`）不影响命中——`pathname` 不带 query。
 */
export const locateNavPage = (pathname: string): NavLocation | null => {
  for (const item of NAV_ITEMS) {
    if (isGroup(item)) {
      const page = item.children.find((child) => child.to === pathname);

      if (page !== undefined) {
        return { group: item, page };
      }

      continue;
    }

    if (item.to === pathname) {
      return { group: null, page: item };
    }
  }

  return null;
};

/**
 * 按入口键找页面入口：置物架页要按「内容属于哪一页」拼来源段，
 * 它手上只有内容的存储域（与入口键同名），没有路由。
 */
export const locateNavKey = (key: string): NavLinkItem | null => {
  for (const item of NAV_ITEMS) {
    if (isGroup(item)) {
      const page = item.children.find((child) => child.key === key);

      if (page !== undefined) {
        return page;
      }

      continue;
    }

    if (item.key === key) {
      return item;
    }
  }

  return null;
};
