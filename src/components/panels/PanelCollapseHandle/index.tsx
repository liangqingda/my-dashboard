/**
 * 面板右边缘的收起 / 展开按钮：始终压在右侧那条分界线上，平时不显形，
 * hover / 按下才浮出一条短竖线，点一下开合。
 *
 * 面板收起后都还留着宽度（主导航与弹窗目录列都收成图标轨），右边缘那条分界线一直在，
 * 所以收起态只有一种画法：热区与展开态完全一样、不另画箭头——这条边本身就是入口。
 *
 * 只负责外观与点击；收起状态由调用方持有（主导航存 `app:sidebar`，弹窗目录列存在这一层预览的
 * 偏好对象里）。面板宽度固定，边缘不承担拖拽改宽，所以这里是一个普通按钮，
 * `Enter` / `空格` 走原生按钮行为。
 * 绝对定位取最近的定位祖先当包含块，所以父级必须是 `position: relative`（或本身是固定定位的外壳），
 * 且不能 `overflow: hidden`——热区会伸出面板右侧 5px。
 */

import { UnstyledButton } from '@mantine/core';

import type { PanelCollapseHandleProps } from './types';

import styles from './index.scss';

const PanelCollapseHandle = ({
  collapsed,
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
      className={styles.handle}
      onClick={onToggle}
      type="button"
    />
  );
};

export default PanelCollapseHandle;
