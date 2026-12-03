import { useEffect, useRef, useState } from 'react';
import { AppShell, useComputedColorScheme } from '@mantine/core';

import PanelCollapseHandle from '@/components/panels/PanelCollapseHandle';
import { useDock } from '@/dock/hooks/useDock';
import Header from '@/layouts/Header';
import Sidebar from '@/layouts/Sidebar';
import { useSettings } from '@/settings/hooks/useSettings';
import { cx } from '@/utils/cx';
import { DOCK_TOGGLE_KEY } from '@/utils/global-shortcuts';
import { isTypingTarget } from '@/utils/typing-target';
import { fileThumbUrl } from '@/utils/media-urls';

import type { BasicLayoutProps } from './types';
import {
  LAYOUT_TRANSITION_DURATION,
  SIDEBAR_DEFAULT_WIDTH,
  WALLPAPER_THUMB_SIZE,
} from './constants';
import { useSidebarCollapse } from './hooks/useSidebarCollapse';

import styles from './index.scss';

const BasicLayout = ({ children }: BasicLayoutProps) => {
  const [opened, setOpened] = useState(false);
  const dock = useDock();
  /** 网站背景：设了且当前是暗色，就把整站换成玻璃面（顶栏 / 侧栏 / 内容区从同一张图后面透出来） */
  const { settings } = useSettings();
  const { wallpaper, sidebarHoverExpand } = settings;
  /** 亮色主题不铺背景：回主题默认底色，存的路径保留，切回暗色再生效 */
  const isDark = useComputedColorScheme('light') === 'dark';
  const wallpaperActive = wallpaper !== null && isDark;
  const dockRef = useRef(dock);
  /** 指针是否停在收起后的图标轨上：悬停浮层展开的临时态，不落存储 */
  const [hoverOpen, setHoverOpen] = useState(false);
  /** AppShell 根节点：侧栏宽度的两个 CSS 变量挂在它身上 */
  const shellRef = useRef<HTMLDivElement>(null);
  const { collapsed, isDesktop, toggle: toggleSidebar } =
    useSidebarCollapse(shellRef, hoverOpen && sidebarHoverExpand);
  /**
   * 悬停浮层：仅在桌面档、已收起、开关允许且指针停在侧栏上时展开；
   * 开关关掉或指针离开图标轨就缩回窄轨。
   */
  const floating = collapsed && hoverOpen && sidebarHoverExpand && isDesktop;
  /**
   * 单项悬停浮层：整栏悬停展开关闭（`sidebarHoverExpand` 为否）时才开——
   * 轨道单项 hover 浮出自身与子级；整栏悬停展开时由整层面板承担，不再叠单项浮层。
   */
  const flyout = collapsed && !sidebarHoverExpand && isDesktop;

  // 键位在 window 上只挂一次，回调里读最新程序坞状态；渲染阶段不写 ref
  useEffect(() => {
    dockRef.current = dock;
  }, [dock]);

  /*
   * Esc 收起移动端侧栏；`J` 开合程序坞（弹窗开着、含全屏时也生效）；
   * ⌘← / ⌘→ 按程序坞顺序切上一条 / 下一条
   * （切程序坞的另一套键位在 `FreeModal`，单键 m 归外壳的弹窗快捷键）。
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpened(false);
        return;
      }

      /*
       * 单键开合程序坞：带修饰键不算，正在输入时字符归输入框，按住连发只当一次。
       * 坞里一条都没有时 `toggleDockOpen` 返回 false，这一下放行。
       */
      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.repeat &&
        event.key.toLowerCase() === DOCK_TOGGLE_KEY &&
        !isTypingTarget(event.target) &&
        dockRef.current.toggleDockOpen()
      ) {
        event.preventDefault();
        return;
      }

      if (!event.metaKey || event.repeat) {
        return;
      }

      if (
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
        !isTypingTarget(event.target)
      ) {
        if (dockRef.current.stepWindow(event.key === 'ArrowLeft' ? -1 : 1)) {
          event.preventDefault();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <AppShell
      className={cx(
        styles.app,
        wallpaperActive && styles.glass,
        collapsed && styles.collapsed,
        floating && styles.float,
      )}
      header={{ height: 44 }}
      navbar={{
        breakpoint: 'sm',
        width: SIDEBAR_DEFAULT_WIDTH,
        collapsed: { mobile: !opened },
      }}
      padding={0}
      ref={shellRef}
      transitionDuration={LAYOUT_TRANSITION_DURATION}
      transitionTimingFunction="var(--app-ease-layout)"
      withBorder={false}
    >
      {/*
        整站背景：固定铺在 AppShell 之下（`z-index: -1`），本身做一层虚化——
        「背景有毛玻璃效果」就落在这一层，上面的顶栏 / 侧栏 / 内容区再各取半透明面。
        用行内 `backgroundImage` 而不是 class：路径每用户不同，拼在 URL 里统一走中间件取图。
        取 512 档缩略图而不是原图：原图解码约 60 MB，铺满全屏再叠 blur 就是整屏合成层，
        而这里只会虚化到看不出细节（档位口径见 `WALLPAPER_THUMB_SIZE`）。
      */}
      {wallpaperActive === false ? null : (
        <div
          aria-hidden="true"
          className={styles.wallpaper}
          style={{
            backgroundImage: `url("${fileThumbUrl(wallpaper, WALLPAPER_THUMB_SIZE)}")`,
          }}
        />
      )}
      <AppShell.Header className={styles.header}>
        <Header
          menuOpened={opened}
          onToggleMenu={() => setOpened((current) => !current)}
        />
      </AppShell.Header>
      <AppShell.Navbar
        className={styles.navbar}
        id="main-navigation"
        onMouseEnter={() => setHoverOpen(true)}
        onMouseLeave={() => setHoverOpen(false)}
      >
        <Sidebar
          collapsed={collapsed}
          floating={floating}
          flyout={flyout}
          onNavigate={() => setOpened(false)}
          onToggle={toggleSidebar}
        />
        <PanelCollapseHandle
          collapsed={collapsed}
          hidden={!isDesktop || collapsed}
          name="主导航"
          onToggle={toggleSidebar}
        />
      </AppShell.Navbar>
      <AppShell.Main className={styles.main}>
        {/*
          页面内容根：右下角「回到顶部」只认这块里面的滚动（见 `@/hooks/usePageBackToTop`）。
          弹窗、程序坞窗口都经 portal 挂在文档级，滚动它们不该把按钮叫出来。
        */}
        <div className={styles.content} data-page-scroll-root="true">
          {children}
        </div>
      </AppShell.Main>
    </AppShell>
  );
};

export default BasicLayout;
