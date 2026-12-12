/**
 * 系统顶栏：品牌、移动端侧栏开关，右侧系统设置入口。
 *
 * 整页重载收在品牌上：图标与标题整块可点，点了就是浏览器层面重新拉一遍文档与资源
 * （`window.location.reload()`），不单占一颗图标按钮。页面标题栏那颗「刷新」是另一回事——
 * 只重取当前页的数据，两者不要混成同一个动作。
 *
 * 右侧这颗图标按钮与页面标题栏的刻意不同档：尺寸更大一号、常态用 `soft` 语气（更深的墨色），
 * 图标也走「横向调节」，而不是页面设置面板那颗齿轮。否则同一个图标挂在两处，
 * 点下去改的是整站还是当前页面就分不清。
 *
 * 全站外观（配色、毛玻璃浓度、网站背景、弹窗收坞口径、预览续读 / 续播）收在系统设置弹层里，
 * 入口只有这一个；「浅色 / 深色 / 跟随系统」也在这里选，顶栏不再单放一颗主题切换。
 */

import { Burger, Group, Title, UnstyledButton } from '@mantine/core';
import { IconLayoutDashboard } from '@tabler/icons-react';

import SystemSettings from '@/layouts/SystemSettings';
import { SIDEBAR_ICON_SIZE } from '@/layouts/Sidebar';
import { cx } from '@/utils/cx';

import type { HeaderProps } from './types';

import styles from './index.scss';

/** 顶栏那颗设置入口的按钮边长：比页面标题栏的图标按钮大一圈，不与页面里的同类按钮长成一个样 */
const ACTION_SIZE = 26;

const Header = ({ menuOpened, collapsed, onToggleMenu }: HeaderProps) => {
  /** 整页重载：浏览器层面重新拉一遍文档与资源，不做任何「只更新部分数据」的处理 */
  const reloadBrowser = () => window.location.reload();

  return (
    <Group className={styles.inner} gap="sm" h="100%" wrap="nowrap">
      <Burger
        aria-controls="main-navigation"
        aria-expanded={menuOpened}
        aria-label={menuOpened ? '收起导航' : '展开导航'}
        hiddenFrom="sm"
        onClick={onToggleMenu}
        opened={menuOpened}
        size="xs"
      />
      <Title className={styles.title} order={1}>
        <UnstyledButton className={styles.brand} onClick={reloadBrowser}>
          <span
            aria-hidden="true"
            className={cx(styles.brandMark, collapsed && styles.brandMarkRail)}
          >
            <IconLayoutDashboard
              size={collapsed ? SIDEBAR_ICON_SIZE.rail : SIDEBAR_ICON_SIZE.parent}
              stroke={1.9}
            />
          </span>
          <span className={styles.brandLabel}>Dashboard</span>
        </UnstyledButton>
      </Title>

      <Group gap={4} ml="auto" wrap="nowrap">
        <SystemSettings buttonSize={ACTION_SIZE} buttonTone="soft" />
      </Group>
    </Group>
  );
};

export default Header;
