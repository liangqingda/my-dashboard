/**
 * 主导航列的宽度状态：拖右边缘改宽、拖到接近左边就收起成窄轨，点一下边缘在展开 / 收起之间对切。
 *
 * 手势与提交口径在 `@/hooks/usePanelResize`（与预览弹窗的标题目录列共用）；这里负责应用级的落点：
 * 宽度直接写进 AppShell 根元素的两个 CSS 变量（`--app-shell-navbar-width` / `--app-shell-navbar-offset`），
 * 由 AppShell 自己的 `.navbar { width }` 与 `.main` 的左内边距一起读——拖动期间不走 React state，
 * 免得每帧重渲染整个外壳。窄屏（< `sm`）是抽屉，宽度归 AppShell 的媒体规则，这里把内联变量撤掉。
 */

import { useCallback, useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

import { clampPanelMaxWidth, usePanelResize } from '@/hooks/usePanelResize';
import type { PanelWidthPreference } from '@/hooks/usePanelResize';
import { useStoredState } from '@/hooks/useStoredState';
import type { StoredCodec } from '@/utils/local-storage';

import {
  DEFAULT_SIDEBAR_PREFERENCE,
  SIDEBAR_COLLAPSE_WIDTH,
  SIDEBAR_COLLAPSED_OFFSET,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_KEYBOARD_STEP,
  SIDEBAR_MAX_RATIO,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_STORAGE_KEY,
} from '../constants';

/**
 * 宽度偏好的编解码：localStorage 里存成一个 JSON 对象；
 * 读回来时校验类型并夹回允许区间，存储被手工改坏或塞进离谱数值时回落默认，不让脏值决定布局。
 */
const SIDEBAR_CODEC: StoredCodec<PanelWidthPreference> = {
  decode: (raw) => {
    if (raw === null) {
      return DEFAULT_SIDEBAR_PREFERENCE;
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      if (typeof parsed !== 'object' || parsed === null) {
        return DEFAULT_SIDEBAR_PREFERENCE;
      }

      const { collapsed, width } = parsed as {
        collapsed?: unknown;
        width?: unknown;
      };
      const storedWidth =
        typeof width === 'number' && Number.isFinite(width)
          ? Math.min(
              Math.max(Math.round(width), SIDEBAR_MIN_WIDTH),
              SIDEBAR_MAX_WIDTH,
            )
          : null;

      return { collapsed: collapsed === true, width: storedWidth };
    } catch {
      return DEFAULT_SIDEBAR_PREFERENCE;
    }
  },
  encode: (preference) => JSON.stringify(preference),
};

/**
 * 管理主导航列的宽度与收起状态。
 *
 * @param rootRef AppShell 根节点：两个 CSS 变量都挂在它身上，navbar 与 main 各自继承
 * @param navbarRef 侧栏列本身：量当前渲染宽度（收起时为 0）
 * @returns 是否收起（只认桌面档）、是否正在拖拽、拖动条事件属性、当前是不是桌面档
 */
export const useSidebarWidth = (
  rootRef: RefObject<HTMLDivElement | null>,
  navbarRef: RefObject<HTMLDivElement | null>,
) => {
  const theme = useMantineTheme();
  const [preference, setPreference] = useStoredState<PanelWidthPreference>(
    SIDEBAR_STORAGE_KEY,
    SIDEBAR_CODEC,
  );
  const isDesktop = useMediaQuery(
    `(min-width: ${theme.breakpoints.sm})`,
    undefined,
    { getInitialValueInEffect: false },
  );

  /** 桌面档的生效宽度：收起就是 0，展开用偏好或默认 */
  const appliedWidth = preference.collapsed
    ? 0
    : (preference.width ?? SIDEBAR_DEFAULT_WIDTH);

  /**
   * 把宽度落到 AppShell 的两个变量上：列宽按传入值，正文左内边距至少留一条窄轨带，
   * 收起（0）时正文不会顶到视口左边、压住箭头窄轨。
   */
  const applyWidth = useCallback(
    (value: number) => {
      const root = rootRef.current;

      if (root === null) {
        return;
      }

      root.style.setProperty('--app-shell-navbar-width', `${value}px`);
      root.style.setProperty(
        '--app-shell-navbar-offset',
        `${Math.max(value, SIDEBAR_COLLAPSED_OFFSET)}px`,
      );
    },
    [rootRef],
  );

  /*
   * 桌面档才把内联变量钉成偏好宽度；窄屏撤掉，交还 AppShell 的媒体规则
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

    applyWidth(appliedWidth);
  }, [applyWidth, appliedWidth, isDesktop, rootRef]);

  const measureMaxWidth = () =>
    clampPanelMaxWidth({
      available: window.innerWidth,
      maxWidth: SIDEBAR_MAX_WIDTH,
      minWidth: SIDEBAR_MIN_WIDTH,
      ratio: SIDEBAR_MAX_RATIO,
    });

  const measureWidth = () =>
    Math.round(navbarRef.current?.getBoundingClientRect().width ?? 0);

  const { dragging, handleProps } = usePanelResize({
    collapsed: preference.collapsed,
    collapseWidth: SIDEBAR_COLLAPSE_WIDTH,
    defaultWidth: SIDEBAR_DEFAULT_WIDTH,
    keyboardStep: SIDEBAR_KEYBOARD_STEP,
    measureMaxWidth,
    measureWidth,
    minWidth: SIDEBAR_MIN_WIDTH,
    /* 落偏好后由上面的 layout effect 把新宽度写到根元素，宽度过渡生效 */
    onCommit: setPreference,
    onPreview: (previewWidth) => {
      if (!isDesktop) {
        return;
      }

      /* 松手 / 取消时回到偏好宽度；拖动中直接跟着指针走，不经过 React 状态 */
      applyWidth(previewWidth ?? appliedWidth);
    },
    width: preference.width,
  });

  return {
    /** 是否收起：窄屏是抽屉，收起偏好不生效 */
    collapsed: isDesktop && preference.collapsed,
    /** 是否正在拖拽：期间关掉 AppShell 的宽度过渡，宽度直接跟指针 */
    dragging,
    /** 拖动条（收起时承担「展开窄轨」）的事件属性 */
    handleProps,
    /** 当前是不是桌面档：不是就整条拖动条隐藏 */
    isDesktop,
  };
};
