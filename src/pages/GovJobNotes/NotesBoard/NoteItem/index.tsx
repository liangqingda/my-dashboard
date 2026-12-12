import { memo } from 'react';
import { Badge, UnstyledButton } from '@mantine/core';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import {
  KIND_BADGE_COLORS,
  KIND_LABELS,
  nextReviewLabel,
} from '../../utils/notes';

import type { NoteItemProps } from './types';

import styles from './index.scss';

/**
 * 看板里的一条：类型徽标 + 标题 + 下次复习 / 复习次数。
 * 标题放不下时收省略号，悬停弹完整标题；整条点击打开只读预览。
 */
const NoteItem = memo(({ item, onOpen }: NoteItemProps) => {
  const due = nextReviewLabel(item.nextReviewAt);
  const review =
    item.reviewCount === 0 ? '未复习' : `复习 ${item.reviewCount} 次`;

  return (
    <li className={styles.row} data-content-anchor={item.name}>
      <UnstyledButton
        aria-label={`预览 ${item.title}`}
        className={styles.item}
        onClick={() => onOpen(item.name)}
        type="button"
      >
        <span className={styles.head}>
          <Badge
            className={styles.badge}
            color={KIND_BADGE_COLORS[item.kind]}
            size="xs"
            variant="light"
          >
            {KIND_LABELS[item.kind]}
          </Badge>
          <FreeTruncatedText
            className={styles.name}
            ellipsis="end"
            position="top"
            text={item.title}
          />
        </span>
        <span className={styles.meta}>
          <span className={styles.due}>{due}</span>
          <span>{review}</span>
        </span>
      </UnstyledButton>
    </li>
  );
});

export default NoteItem;
