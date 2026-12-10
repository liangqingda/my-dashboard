/**
 * 弹层面板底部的一行收尾：右侧「重置」。
 *
 * 两处面板（预览弹窗的正文筛选、英语列表的笔记筛选）原本各写一遍，
 * 外观还分叉了——一个手写 `UnstyledButton` + 自定义 scss，一个用组件库 `Button`。
 * 现在统一走组件库的 `Button variant="subtle" size="compact-xs"`，
 * 这里只管排布与置灰口径；动作由调用方给。
 */

import { Button, Group } from '@mantine/core';

import { cx } from '@/utils/cx';

import type { FreePanelFooterProps } from './types';

import styles from './index.scss';

const FreePanelFooter = ({
  className,
  disabled,
  onReset,
  scrolling = false,
}: FreePanelFooterProps) => (
  <Group
    align="flex-start"
    className={cx(styles.root, scrolling && styles.scrolling, className)}
    gap={8}
    justify="flex-end"
    wrap="nowrap"
  >
    <Button
      className={styles.reset}
      disabled={disabled}
      onClick={onReset}
      size="compact-xs"
      type="button"
      variant="subtle"
    >
      重置
    </Button>
  </Group>
);

export default FreePanelFooter;
