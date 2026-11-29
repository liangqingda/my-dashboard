import { useEffect, useRef, useState } from 'react';
import { AppShell } from '@mantine/core';

import PanelResizeHandle from '@/components/panels/PanelResizeHandle';
import { useDock } from '@/dock/hooks/useDock';
import Header from '@/layouts/Header';
import Sidebar from '@/layouts/Sidebar';
import { setInputModality } from '@/utils/input-modality';
import { isTypingTarget } from '@/utils/typing-target';

import type { BasicLayoutProps } from './types';
import {
  LAYOUT_TRANSITION_DURATION,
  SIDEBAR_DEFAULT_WIDTH,
} from './constants';
import { useSidebarWidth } from './hooks/useSidebarWidth';

import styles from './index.scss';

const BasicLayout = ({ children }: BasicLayoutProps) => {
  const [opened, setOpened] = useState(false);
  const dock = useDock();
  const dockRef = useRef(dock);
  /** AppShell 根节点：侧栏宽度的两个 CSS 变量挂在它身上 */
  const shellRef = useRef<HTMLDivElement>(null);
  /** 侧栏列本身：拖拽时量当前宽度 */
  const navbarRef = useRef<HTMLDivElement>(null);
  const { collapsed, dragging, handleProps, isDesktop } = useSidebarWidth(
    shellRef,
    navbarRef,
  );

  // 键位在 window 上只挂一次，回调里读最新程序坞状态；渲染阶段不写 ref
  useEffect(() => {
    dockRef.current = dock;
  }, [dock]);

  /*
   * Esc 收起移动端侧栏；⌘M 收起当前最上层可收起的弹窗；
   * ⌘← / ⌘→ 按程序坞顺序切上一条 / 下一条（键位统一挂在外壳上）。
   *
   * 顺带记输入方式：指针按下后全站不画焦点环（macOS 全键盘控制 / 弹窗关后焦点归还会让
   * 鼠标点过的按钮也命中 `:focus-visible`），按键再切回键盘口径。
   */
  useEffect(() => {
    setInputModality('pointer');

    const onPointerDown = () => setInputModality('pointer');

    const onKeyDown = (event: KeyboardEvent) => {
      setInputModality('keyboard');

      if (event.key === 'Escape') {
        setOpened(false);
        return;
      }

      if (!event.metaKey || event.repeat) {
        return;
      }

      if (event.key.toLowerCase() === 'm') {
        if (dockRef.current.minimizeTop()) {
          event.preventDefault();
        }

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

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <AppShell
      className={styles.app}
      header={{ height: 44 }}
      mod={{ resizing: dragging }}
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
      <AppShell.Header className={styles.header}>
        <Header
          menuOpened={opened}
          onToggleMenu={() => setOpened((current) => !current)}
        />
      </AppShell.Header>
      <AppShell.Navbar
        className={styles.navbar}
        id="main-navigation"
        ref={navbarRef}
      >
        <Sidebar
          collapsed={collapsed}
          onNavigate={() => setOpened(false)}
        />
        <PanelResizeHandle
          collapsed={collapsed}
          handleProps={handleProps}
          hidden={!isDesktop}
          name="主导航"
        />
      </AppShell.Navbar>
      <AppShell.Main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </AppShell.Main>
    </AppShell>
  );
};

export default BasicLayout;
