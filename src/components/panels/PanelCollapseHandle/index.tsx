/**
 * 面板右边缘的收起 / 展开按钮：始终压在右侧那条分界线上，平时不显形，
 * hover / 按下才浮出一条短竖线，点一下开合。
 *
 * 面板收起后还有宽度（收成图标轨）时，热区与展开态一模一样、不另画箭头——分界线还在，
 * 用户照样找得到这条边。面板宽度归零时（弹窗的标题目录列）连边都没了，才改铺一条
 * 带右向箭头的窄轨兜住入口。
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
  collapsedStyle = 'inset',
  hidden = false,
  name,
  onToggle,
}: PanelCollapseHandleProps) => {
  if (hidden) {
    return null;
  }

  /** 归零式收起：连条边都没了，只剩这条窄轨可以摸，得露个箭头当入口 */
  const showArrow = collapsed && collapsedStyle === 'inset';

  return (
    <UnstyledButton
      aria-expanded={!collapsed}
      aria-label={`${collapsed ? '展开' : '收起'}${name}`}
      className={cx(styles.handle, showArrow && styles.handleCollapsed)}
      onClick={onToggle}
      type="button"
    >
      {showArrow ? <IconChevronRight aria-hidden size={13} /> : null}
    </UnstyledButton>
  );
};

export default PanelCollapseHandle;
