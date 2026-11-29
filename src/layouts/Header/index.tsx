/**
 * 系统顶栏：品牌、移动端侧栏开关、系统设置入口与主题切换（主题贴最右，手最短）。
 * 程序坞的显隐由它自己的右下角按钮控制；全站外观（毛玻璃浓度、网站背景、弹窗收坞口径、
 * 预览续读 / 续播）收在系统设置弹层里，入口只有这一个。
 */

import {
  ActionIcon,
  Burger,
  Group,
  Title,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  IconLayoutDashboard,
  IconMoon,
  IconSun,
} from '@tabler/icons-react';

import SystemSettings from '@/layouts/SystemSettings';

import type { HeaderProps } from './types';

import styles from './index.scss';

const ICON_SIZE = 15;

const Header = ({ menuOpened, onToggleMenu }: HeaderProps) => {
  const { setColorScheme } = useMantineColorScheme();
  const isDark = useComputedColorScheme('light') === 'dark';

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
      <Group className={styles.brand} gap={8} wrap="nowrap">
        <span aria-hidden="true" className={styles.brandMark}>
          <IconLayoutDashboard size={14} stroke={2} />
        </span>
        <Title className={styles.title} order={1}>
          My Dashboard
        </Title>
      </Group>

      <Group gap={4} ml="auto" wrap="nowrap">
        <SystemSettings />
        <Tooltip label={isDark ? '切换到亮色主题' : '切换到暗色主题'} withArrow>
          <ActionIcon
            aria-label={isDark ? '切换到亮色主题' : '切换到暗色主题'}
            className={styles.iconButton}
            onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
            size={26}
            variant="subtle"
          >
            {isDark ? (
              <IconSun size={ICON_SIZE} />
            ) : (
              <IconMoon size={ICON_SIZE} />
            )}
          </ActionIcon>
        </Tooltip>
      </Group>
    </Group>
  );
};

export default Header;
