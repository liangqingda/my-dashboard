/**
 * 面板右边缘的收起 / 展开按钮：展开时压在右侧分界线上，收起后面板宽度归零，
 * 它改成贴住边缘的一条窄轨、露一个向右的箭头，点一下就能还原。
 *
 * 只负责外观与点击；收起状态由调用方持有（主导航存 `app:sidebar`，弹窗目录列存在这一层预览的
 * 偏好对象里）。面板宽度固定，边缘不承担拖拽改宽，所以这里是一个普通按钮，
 * `Enter` / `空格` 走原生按钮行为。
 * 绝对定位取最近的定位祖先当包含块，所以父级必须是 `position: relative`（或本身是固定定位的外壳），
 * 且不能 `overflow: hidden`——热区会伸出面板右侧 5px。
 */

import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { PanelCollapseHandleProps } from './types';

import styles from './index.scss';

const PanelCollapseHandle = ({
  collapsed,
  collapsedSide = 'left',
  hidden = false,
  name,
  onToggle,
}: PanelCollapseHandleProps) => {
  if (hidden) {
    return null;
  }

  return (
    <UnstyledButton
      aria-expanded={!collapsed}
      aria-label={`${collapsed ? '展开' : '收起'}${name}`}
      className={cx(
        styles.handle,
        collapsed && styles.handleCollapsed,
        collapsed &&
          (collapsedSide === 'right'
            ? styles.handleCollapsedRight
            : styles.handleCollapsedLeft),
      )}
      onClick={onToggle}
      type="button"
    >
      {collapsed ? <IconChevronRight aria-hidden size={13} /> : null}
    </UnstyledButton>
  );
};

export default PanelCollapseHandle;
