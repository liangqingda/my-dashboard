/**
 * 标题导航的单条：可点击标题文本 + 右侧展开 / 收起热区（有子标题时）。
 * 点标题文字始终是跳到正文；有子标题的条目，标题右侧直到行尾的整段都是展开 / 收起热区，
 * 热区比只点那颗折叠图标大得多——文字排得多短，都有一大片能点。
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
      className={cx(
        styles.row,
        LEVEL_CLASS[level],
        active && styles.active,
      )}
      ref={rowRef}
    >
      <FreeTruncatedText
        /* 有子标题时标题按自己的文字宽度收，余下的整段留给右侧热区 */
        className={cx(styles.item, hasChildren && styles.itemBranch)}
        disabled={disabled}
        /* 目录列宽可拖，宽度事后会变：走尾部省略，middle 的拼法跟不上拖拽 */
        ellipsis="end"
        onClick={onSelect}
        text={text}
      />
      {hasChildren ? (
        <UnstyledButton
          aria-expanded={expanded}
          aria-label={expanded ? '收起子标题' : '展开子标题'}
          className={styles.toggle}
          disabled={disabled}
          onClick={onToggle}
          type="button"
        >
          <IconChevronDown
            aria-hidden="true"
            className={cx(styles.chevron, !expanded && styles.collapsed)}
            size={12}
            stroke={1.9}
          />
        </UnstyledButton>
      ) : null}
    </div>
  );
};

export default OutlineNavItem;
