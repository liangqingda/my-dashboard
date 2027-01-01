/**
 * 标题目录收起后的图标轨：一列 32px 见方的图标块，点一下跳到那一节标题。
 *
 * 与页面主导航的窄轨同一套口径——收起不是归零，留一列只露图标的窄轨（48px）。
 * 单根文档同时列出根标题及其直接子标题；其余文档只列**最外层的父级标题**（子标题不进轨，要看得展开那一列），每项只露图标：
 * 图标取标题行首的 emoji（英语笔记的标题都以 emoji 打头），没有才回退到默认的标题图标。
 * 轨里没有文字，所以悬停浮层要补两件事：这一颗是哪一节（父级一行），
 * 以及这一组里还有哪些子标题（引导线下缩进列出，点哪一行都跳到那一节）；
 * 点浮层里的行会把它重新挂载成关闭态——浮层是自管开合的，不这么做它会一直盖住刚跳过去的那一段。
 * 轨常驻挂载，收起 / 展开只切透明度与 `visibility`：列宽在 248 / 296 与 48 之间过渡时，
 * 图标不跟着重新居中（轨固定贴列左缘、宽 48px，见 `index.scss`）。
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { HoverCard, UnstyledButton } from '@mantine/core';
import { IconHash } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { SHELF_POPOVER_Z_INDEX } from '@/shelf/constants';
import { cx } from '@/utils/cx';

import type { OutlineNavRailProps } from '../../types';
import { findOutlineKeyPath, revealRowInScroller } from '../utils';

import { RAIL_FLYOUT_DEPTH_STEP, RAIL_FLYOUT_WIDTH, RAIL_ICON_SIZE } from './constants';
import { leadingHeadingIcon, listSubtreeRows } from './utils';

import styles from './index.scss';

/**
 * 标题浮层：轨里只剩图标，浮层是唯一能读到「这一颗是哪一节」的地方。
 * 位置、宽度与主导航的分组浮层一致；层级抬到弹窗内就近弹层那一档——
 * 置物架恢复出来的窗比普通弹窗高一层，门户里用默认档会被窗压住。
 */
const FLYOUT_PROPS = {
  closeDelay: 150,
  interactive: true,
  offset: 8,
  position: 'right',
  width: RAIL_FLYOUT_WIDTH,
  withArrow: true,
  withinPortal: true,
  zIndex: SHELF_POPOVER_Z_INDEX,
} as const;

const OutlineNavRail = ({
  activeIndex,
  collapsed,
  disabled,
  nodes,
  onSelect,
}: OutlineNavRailProps) => {
  /** 单一文档标题下的章节也需要独立入口。 */
  const railNodes = useMemo(() => {
    if (nodes.length !== 1 || nodes[0].children.length === 0) {
      return nodes;
    }

    const [root] = nodes;

    return [{ ...root, children: [] }, ...root.children];
  }, [nodes]);

  /**
   * 点亮哪一颗：轨里只有父级标题，当前小节可能更靠里，所以取它的根节点。
   * 与主导航窄轨同一条口径——窄轨里子项不可见，父项才跟着点亮。
   */
  const activeRootKey = useMemo(() => {
    const path = findOutlineKeyPath(railNodes, activeIndex);

    return path.length > 0 ? path[0] : null;
  }, [activeIndex, railNodes]);
  const activeRef = useRef<HTMLButtonElement | null>(null);
  /**
   * 浮层的版本号：`HoverCard` 自己管开合，没有「现在关掉」的入口，
   * 改一次 key 让它以关闭态重新挂载就是唯一能收起的办法（见文件头）。
   */
  const [flyoutVersion, setFlyoutVersion] = useState(0);

  /** 当前小节滚进轨的可视区：目录长时点亮的父级不该藏在滚动区外 */
  useEffect(() => {
    if (collapsed) {
      revealRowInScroller(activeRef.current);
    }
  }, [activeRootKey, collapsed]);

  /** 点浮层里的标题：跳过去，顺手把浮层收掉 */
  const jumpFromFlyout = (index: number) => {
    onSelect(index);
    setFlyoutVersion((version) => version + 1);
  };

  return (
    <div className={cx(styles.rail, collapsed && styles.railOpen)}>
      {railNodes.map((node) => {
        const active = node.heading.key === activeRootKey;
        const icon = leadingHeadingIcon(node.heading.text);
        const rows = listSubtreeRows(node.children);

        return (
          <HoverCard
            {...FLYOUT_PROPS}
            key={`${node.heading.key}:${flyoutVersion}`}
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
            <HoverCard.Dropdown className={styles.flyout}>
              <FreeTruncatedText
                className={cx(styles.flyoutRow, styles.flyoutParent)}
                disabled={disabled}
                ellipsis="end"
                onClick={() => jumpFromFlyout(node.index)}
                text={node.heading.text}
              />
              {rows.length > 0 ? (
                <div className={styles.flyoutChildren}>
                  {rows.map(({ depth, node: child }) => (
                    <div
                      key={child.heading.key}
                      style={{ paddingInlineStart: (depth - 1) * RAIL_FLYOUT_DEPTH_STEP }}
                    >
                      <FreeTruncatedText
                        className={cx(
                          styles.flyoutRow,
                          child.index === activeIndex && styles.flyoutRowActive,
                        )}
                        disabled={disabled}
                        ellipsis="end"
                        onClick={() => jumpFromFlyout(child.index)}
                        text={child.heading.text}
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </HoverCard.Dropdown>
          </HoverCard>
        );
      })}
    </div>
  );
};

export default OutlineNavRail;
