/**
 * 系统顶栏：品牌、移动端侧栏开关，右侧一组全局图标按钮（自左向右：系统设置、主题切换——
 * 主题贴最右，手最短）。
 *
 * 整页重载收在品牌上：图标与标题整块可点，点了就是浏览器层面重新拉一遍文档与资源
 * （`window.location.reload()`），不单占一颗图标按钮。页面标题栏那颗「刷新」是另一回事——
 * 只重取当前页的数据，两者不要混成同一个动作。
 *
 * 右侧这组图标按钮与页面标题栏的刻意不同档：尺寸更大一号、常态用 `soft` 语气（更深的墨色），
 * 图标也各走一套——设置用横向调节，而不是页面设置面板那颗齿轮。否则同一个图标挂在两处，
 * 点下去改的是整站还是当前页面就分不清。
 *
 * 程序坞的显隐由它自己的右下角按钮控制；全站外观（毛玻璃浓度、网站背景、弹窗收坞口径、
 * 预览续读 / 续播）收在系统设置弹层里，入口只有这一个。
 */

import {
  Burger,
  Group,
  Title,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { IconLayoutDashboard, IconMoon, IconSun } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import SystemSettings from '@/layouts/SystemSettings';
import { SIDEBAR_ICON_SIZE } from '@/layouts/Sidebar';
import { cx } from '@/utils/cx';

import type { HeaderProps } from './types';

import styles from './index.scss';

/** 顶栏那组全局控件的图标尺寸 / 线宽 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** 顶栏按钮边长：比页面标题栏的图标按钮大一圈，不与页面里的同类按钮长成一个样 */
const ACTION_SIZE = 26;

const Header = ({ menuOpened, collapsed, onToggleMenu }: HeaderProps) => {
  const { setColorScheme } = useMantineColorScheme();
  const isDark = useComputedColorScheme('light') === 'dark';
  const themeLabel = isDark ? '切换到亮色主题' : '切换到暗色主题';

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
        <FreeIconAction
          label={themeLabel}
          onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
          size={ACTION_SIZE}
          tone="soft"
        >
          {isDark ? (
            <IconSun size={ICON_SIZE} stroke={ICON_STROKE} />
          ) : (
            <IconMoon size={ICON_SIZE} stroke={ICON_STROKE} />
          )}
        </FreeIconAction>
      </Group>
    </Group>
  );
};

export default Header;
