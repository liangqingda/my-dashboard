/**
 * 标题导航的单条：可点击标题文本 + 右侧展开 / 收起热区（有子标题时）。
 * 点标题文字始终是跳到正文；有子标题的条目，标题右侧直到行尾的整段都是展开 / 收起热区，
 * 热区比只点那颗折叠图标大得多——文字排得多短，都有一大片能点。
 * 被激活时把自己滚进目录的可视范围，长目录里高亮不会藏在滚动区外。
 * 省略号与「截断才弹 tip」交给公共组件 FreeTruncatedText；有子标题时 tip 正文下方附一份
 * 直接子标题清单，点哪一行跳到哪一节（不递归孙级）。
 */

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import type { OutlineNavItemProps } from '../../types';
import { revealRowInScroller } from '../utils';

import { LEVEL_CLASS } from './constants';

import styles from './index.scss';

/** tip 里列出来的直接子标题清单：层级靠缩进表达，只摊直接一层，不递归孙级 */
const buildSubtitleTip = (
  subtitles: OutlineNavItemProps['subtitleNodes'],
  onJump: (index: number) => void,
  disabled: boolean,
): ReactNode => {
  if (!subtitles || subtitles.length === 0) {
    return undefined;
  }

  return (
    <div className={styles.tipChildren}>
      {subtitles.map((child) => (
        <button
          className={styles.tipChildRow}
          disabled={disabled}
          key={child.heading.key}
          onClick={() => onJump(child.index)}
          type="button"
        >
          {child.heading.text}
        </button>
      ))}
    </div>
  );
};

const OutlineNavItem = ({
  active,
  disabled,
  expanded,
  hasChildren,
  level,
  onSelect,
  onSelectIndex,
  onToggle,
  subtitleNodes,
  text,
}: OutlineNavItemProps) => {
  /**
   * 子标题清单浮层只在该条目收起时才需要：展开态子标题已经在目录里列出来了，
   * hover 再叠一份清单是重复；收起态才从浮层看子级。文案截断时 tip 只提示文案本身。
   */
  const showSubtitleTip = hasChildren && !expanded;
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
        /* 目录条目最多两行，超出尾部省略；两行仍放不下由 hover tip 给全文 */
        lines={2}
        onClick={onSelect}
        text={text}
        /* 子标题行点哪一行跳哪一节，传的是可以直接吃下标的跳转（不是本条已闭好下标的那条） */
        tipExtra={buildSubtitleTip(subtitleNodes, onSelectIndex, disabled)}
        /* 子清单只在收起态进浮层；展开态清单已在目录里，不重复弹 */
        tipExtraVisible={showSubtitleTip}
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
            size={15}
            stroke={1.9}
          />
        </UnstyledButton>
      ) : null}
    </div>
  );
};

export default OutlineNavItem;
