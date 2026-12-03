/**
 * 主导航列的收起状态：列宽固定为默认宽度，点右边缘的按钮在展开 / 收起之间对切。
 *
 * 收起态不是整条归零：收成 `SIDEBAR_RAIL_WIDTH` 宽的图标轨（只露图标）；`floating`
 * （悬停浮层展开）时列宽回到默认值、浮在内容之上，正文内边距仍只让出轨宽。
 * 收起状态写进 localStorage（`app:sidebar`，值就是开关本身）；宽度落到 AppShell 根元素的
 * 两个 CSS 变量（`--app-shell-navbar-width` / `--app-shell-navbar-offset`），由 navbar 与
 * main 各自继承。窄屏（< `sm`）是抽屉，宽度归 AppShell 的媒体规则，这里把内联变量撤掉。
 */

import { useCallback, useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_RAIL_WIDTH,
  SIDEBAR_STORAGE_KEY,
} from '../constants';

/**
 * 管理主导航列的收起状态。
 *
 * @param rootRef AppShell 根节点：两个 CSS 变量都挂在它身上，navbar 与 main 各自继承
 * @param floating 悬停浮层是否展开：展开时列宽回默认值，正文内边距仍按图标轨让位
 * @returns 是否收起（只认桌面档）、当前是不是桌面档、开合动作
 */
export const useSidebarCollapse = (
  rootRef: RefObject<HTMLDivElement | null>,
  floating: boolean,
) => {
  const theme = useMantineTheme();
  const [collapsed, setCollapsed] = useStoredState<boolean>(
    SIDEBAR_STORAGE_KEY,
    FLAG_CODEC,
  );
  const isDesktop = useMediaQuery(
    `(min-width: ${theme.breakpoints.sm})`,
    undefined,
    { getInitialValueInEffect: false },
  );

  /**
   * 把宽度落到 AppShell 的两个变量上：浮层展开时列宽取默认值；收起态列宽与正文左内边距
   * 都按图标轨让位；展开态两者都取默认列宽。
   */
  const applyWidth = useCallback(
    (collapsedValue: boolean, floatingValue: boolean) => {
      const root = rootRef.current;

      if (root === null) {
        return;
      }

      const baseWidth = collapsedValue
        ? SIDEBAR_RAIL_WIDTH
        : SIDEBAR_DEFAULT_WIDTH;
      const width = floatingValue ? SIDEBAR_DEFAULT_WIDTH : baseWidth;
      const offset = collapsedValue
        ? SIDEBAR_RAIL_WIDTH
        : SIDEBAR_DEFAULT_WIDTH;

      root.style.setProperty('--app-shell-navbar-width', `${width}px`);
      root.style.setProperty('--app-shell-navbar-offset', `${offset}px`);
    },
    [rootRef],
  );

  /*
   * 桌面档才把内联变量钉成固定宽度；窄屏撤掉，交还 AppShell 的媒体规则
   * （抽屉宽度 100% / 偏移 0px）——在窄屏上留着内联宽度会把抽屉压成一条。
   */
  useLayoutEffect(() => {
    const root = rootRef.current;

    if (root === null) {
      return;
    }

    if (!isDesktop) {
      root.style.removeProperty('--app-shell-navbar-width');
      root.style.removeProperty('--app-shell-navbar-offset');

      return;
    }

    applyWidth(collapsed, floating);
  }, [applyWidth, collapsed, floating, isDesktop, rootRef]);

  const toggle = useCallback(() => {
    setCollapsed(!collapsed);
  }, [collapsed, setCollapsed]);

  return {
    /** 是否收起：窄屏是抽屉，收起偏好不生效 */
    collapsed: isDesktop && collapsed,
    /** 当前是不是桌面档：不是就整条收起按钮隐藏 */
    isDesktop,
    /** 点一下在展开 / 收起之间对切 */
    toggle,
  };
};
