/**
 * 面板右边缘的拖动条：拖右边缘改宽度、点一下边缘在展开 / 收起之间对切。
 *
 * 手势、点击与拖动的区分、松手落宽的规则都在 `@/hooks/usePanelResize`；这里只管外观与无障碍：
 * 平时不显形，hover / 聚焦 / 拖动时浮出一条短竖线；收起后面板宽度归零，它改成贴住边缘的一条窄轨、
 * 露一个向右的箭头，点它或往右拖就能还原。绝对定位取最近的定位祖先当包含块，所以父级必须是
 * `position: relative`（或本身是固定定位的外壳），且不能 `overflow: hidden`——热区会伸出面板右侧 5px。
 */

import { IconChevronRight } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { PanelResizeHandleProps } from './types';

import styles from './index.scss';

const PanelResizeHandle = ({
  collapsed,
  handleProps,
  hidden = false,
  name,
}: PanelResizeHandleProps) => {
  if (hidden) {
    return null;
  }

  return (
    <div
      aria-label={`${collapsed ? '展开' : '收起'}${name}`}
      aria-orientation="vertical"
      className={cx(styles.handle, collapsed && styles.handleCollapsed)}
      role="separator"
      tabIndex={0}
      {...handleProps}
    >
      {collapsed ? <IconChevronRight aria-hidden size={13} /> : null}
    </div>
  );
};

export default PanelResizeHandle;
