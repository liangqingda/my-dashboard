import { Group, Kbd } from '@mantine/core';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import type { FreeShortcutListProps } from './types';

import styles from './index.scss';

const FreeShortcutList = ({ columns = 2, rows }: FreeShortcutListProps) => (
  <div
    className={cx(
      styles.list,
      columns === 1 ? styles.singleColumn : styles.twoColumns,
    )}
  >
    {rows.map((row) => (
      <Group
        className={styles.row}
        gap="sm"
        justify="space-between"
        key={row.action}
        wrap="nowrap"
      >
        <FreeTruncatedText
          className={styles.action}
          ellipsis="end"
          position="top"
          text={row.action}
        />
        <Group className={styles.keys} gap={4} wrap="nowrap">
          {row.keys.map((key) => (
            <Kbd className={styles.key} key={key} size="xs">
              {key}
            </Kbd>
          ))}
        </Group>
      </Group>
    ))}
  </div>
);

export default FreeShortcutList;
