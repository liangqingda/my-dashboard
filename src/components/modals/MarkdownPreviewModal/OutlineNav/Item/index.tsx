/**
 * 标题导航的单条：可点击标题文本 + 右侧折叠图标（有子标题时）。
 * 整行就是一个按钮：有子标题时点行内任意位置只展开 / 收起、不跳转正文；
 * 没有子标题的叶子条目点行内任意位置才跳到正文。
 * 被激活时把自己滚进目录的可视范围，长目录里高亮不会藏在滚动区外。
 * 省略号与「只在被截断时才弹 tip」交给公共组件 FreeTruncatedText。
 */

import { useEffect, useRef } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import type { OutlineNavItemProps } from '../../types';
import { revealRowInScroller } from '../utils';

import { LEVEL_CLASS } from './constants';

import styles from './index.scss';

const OutlineNavItem = ({
  active,
  disabled,
  expanded,
  hasChildren,
  level,
  onSelect,
  onToggle,
  text,
}: OutlineNavItemProps) => {
  const rowRef = useRef<HTMLDivElement | null>(null);

  /**
   * 只在「刚变成当前小节」时滚一次：布局已提交（父级该展开的也展开完了），
   * 这时量出来的位置才是这一行的真实位置。
   */
  useEffect(() => {
    if (active) {
      revealRowInScroller(rowRef.current);
    }
  }, [active]);

  return (
    <div
      className={cx(styles.row, LEVEL_CLASS[level], active && styles.active)}
      ref={rowRef}
    >
      {/* 整行一个按钮：标题与折叠图标都在里面，点行内哪儿都算点这一条 */}
      <UnstyledButton
        aria-expanded={hasChildren ? expanded : undefined}
        className={styles.rowButton}
        disabled={disabled}
        onClick={hasChildren ? onToggle : onSelect}
        type="button"
      >
        <FreeTruncatedText
          className={styles.item}
          disabled={disabled}
          /* 目录列宽可拖，宽度事后会变：走尾部省略，middle 的拼法跟不上拖拽 */
          ellipsis="end"
          text={text}
        />
        {hasChildren ? (
          <span aria-hidden="true" className={styles.slot}>
            <IconChevronDown
              className={cx(styles.chevron, !expanded && styles.collapsed)}
              size={12}
              stroke={1.9}
            />
          </span>
        ) : null}
      </UnstyledButton>
    </div>
  );
};

export default OutlineNavItem;
