/**
 * 标题目录收起后的图标轨：一列 32px 见方的图标块，点一下跳到那一节标题。
 *
 * 与页面主导航的窄轨同一套口径——收起不是归零，留一列只露图标的窄轨（48px）。
 * 目录项没有自己的图标，统一用默认的标题图标兜住；轨里没有文字，标题全文挂在悬停浮层里，
 * 层级靠图标大小区分（见 `constants.ts`）。
 * 轨常驻挂载，收起 / 展开只切透明度与 `visibility`：列宽在 184 / 232 与 48 之间过渡时，
 * 图标不跟着重新居中（轨固定贴列左缘、宽 48px，见 `index.scss`）。
 */

import { useEffect, useMemo, useRef } from 'react';
import { HoverCard, UnstyledButton } from '@mantine/core';
import { IconHash } from '@tabler/icons-react';

import { DOCK_POPOVER_Z_INDEX } from '@/dock/constants';
import { cx } from '@/utils/cx';

import type { OutlineNavRailProps } from '../../types';
import { flattenOutlineNodes, revealRowInScroller } from '../utils';

import { RAIL_FLYOUT_WIDTH, RAIL_ICON_SIZE } from './constants';

import styles from './index.scss';

/**
 * 标题浮层：轨里只剩图标，浮层是唯一能读到「这一颗是哪一节」的地方。
 * 位置、宽度与主导航的单项浮层一致；层级抬到弹窗内就近弹层那一档——
 * 程序坞恢复出来的窗比普通弹窗高一层，门户里用默认档会被窗压住。
 */
const FLYOUT_PROPS = {
  closeDelay: 150,
  interactive: true,
  offset: 8,
  position: 'right',
  width: RAIL_FLYOUT_WIDTH,
  withArrow: true,
  withinPortal: true,
  zIndex: DOCK_POPOVER_Z_INDEX,
} as const;

const OutlineNavRail = ({
  activeIndex,
  collapsed,
  disabled,
  nodes,
  onSelect,
}: OutlineNavRailProps) => {
  /** 摊平成文档顺序的一列：轨里没有缩进，父标题紧跟着它的子标题 */
  const flat = useMemo(() => flattenOutlineNodes(nodes), [nodes]);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  /** 当前小节滚进轨的可视区：长目录里高亮不该藏在滚动区外 */
  useEffect(() => {
    if (collapsed) {
      revealRowInScroller(activeRef.current);
    }
  }, [activeIndex, collapsed]);

  return (
    <div className={cx(styles.rail, collapsed && styles.railOpen)}>
      {flat.map((node) => {
        const active = node.index === activeIndex;

        return (
          <HoverCard
            {...FLYOUT_PROPS}
            key={node.heading.key}
          >
            <HoverCard.Target>
              <UnstyledButton
                aria-label={node.heading.text}
                className={cx(styles.row, active && styles.rowActive)}
                disabled={disabled}
                onClick={() => onSelect(node.index)}
                ref={active ? activeRef : null}
                type="button"
              >
                <IconHash
                  aria-hidden="true"
                  size={RAIL_ICON_SIZE[node.heading.level]}
                  stroke={1.9}
                />
              </UnstyledButton>
            </HoverCard.Target>
            <HoverCard.Dropdown className={styles.flyout}>{node.heading.text}</HoverCard.Dropdown>
          </HoverCard>
        );
      })}
    </div>
  );
};

export default OutlineNavRail;
