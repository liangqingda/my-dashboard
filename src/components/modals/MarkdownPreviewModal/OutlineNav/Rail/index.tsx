/**
 * 标题目录收起后的图标轨：一列 32px 见方的图标块，点一下跳到那一节标题。
 *
 * 与页面主导航的窄轨同一套口径——收起不是归零，留一列只露图标的窄轨（48px）。
 * 只列**最外层的父级标题**（子标题不进轨，要看得展开那一列），每项只露图标：
 * 图标取标题行首的 emoji（英语笔记的标题都以 emoji 打头），没有才回退到默认的标题图标；
 * 标题全文挂在悬停浮层里（轨里没有文字，这是唯一的可读名）。
 * 轨常驻挂载，收起 / 展开只切透明度与 `visibility`：列宽在 184 / 232 与 48 之间过渡时，
 * 图标不跟着重新居中（轨固定贴列左缘、宽 48px，见 `index.scss`）。
 */

import { useEffect, useMemo, useRef } from 'react';
import { HoverCard, UnstyledButton } from '@mantine/core';
import { IconHash } from '@tabler/icons-react';

import { DOCK_POPOVER_Z_INDEX } from '@/dock/constants';
import { cx } from '@/utils/cx';

import type { OutlineNavRailProps } from '../../types';
import { findOutlineKeyPath, revealRowInScroller } from '../utils';

import { RAIL_FLYOUT_WIDTH, RAIL_ICON_SIZE } from './constants';
import { leadingHeadingIcon } from './utils';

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
  /**
   * 点亮哪一颗：轨里只有父级标题，当前小节可能更靠里，所以取它的根节点。
   * 与主导航窄轨同一条口径——窄轨里子项不可见，父项才跟着点亮。
   */
  const activeRootKey = useMemo(() => {
    const path = findOutlineKeyPath(nodes, activeIndex);

    return path.length > 0 ? path[0] : null;
  }, [activeIndex, nodes]);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  /** 当前小节滚进轨的可视区：目录长时点亮的父级不该藏在滚动区外 */
  useEffect(() => {
    if (collapsed) {
      revealRowInScroller(activeRef.current);
    }
  }, [activeRootKey, collapsed]);

  return (
    <div className={cx(styles.rail, collapsed && styles.railOpen)}>
      {nodes.map((node) => {
        const active = node.heading.key === activeRootKey;
        const icon = leadingHeadingIcon(node.heading.text);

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
                {icon === null ? (
                  <IconHash
                    aria-hidden="true"
                    size={RAIL_ICON_SIZE}
                    stroke={1.9}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={styles.emoji}
                  >
                    {icon}
                  </span>
                )}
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
