/**
 * 可排序表头单元格：表头文字 + 排序图标 + `aria-sort`，整块可点。
 *
 * 全站「可排序的列标题」只有这一种形态：业务表格别自己拼 `Th` + 图标按钮，
 * 也别各自推 `aria-sort`——方向语义与切换规则（`useTableSort`）只有一份，
 * 图标的三种状态（升序 / 降序 / 未激活）跟着这一份走。
 */

import { UnstyledButton } from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconArrowsSort,
} from '@tabler/icons-react';

import FreeTable from '@/components/tables/FreeTable';
import type { SortState } from '@/hooks/useTableSort';
import { cx } from '@/utils/cx';

import type { SortableThProps } from './types';

import styles from './index.scss';

/** 方向 → 图标；未激活的列用双箭头提示「这一列可排序」 */
const SORT_ICONS = { asc: IconArrowUp, desc: IconArrowDown };

/** 当前排序落到 aria-sort 的取值；未激活的列是 none */
const ariaSortOf = <Key extends string>(
  sort: SortState<Key>,
  key: Key,
): 'ascending' | 'descending' | 'none' => {
  if (sort.key !== key) {
    return 'none';
  }

  return sort.direction === 'desc' ? 'descending' : 'ascending';
};

const SortableTh = <Key extends string>({
  className,
  label,
  onSort,
  sort,
  sortKey,
}: SortableThProps<Key>) => {
  const active = sort.key === sortKey;
  const SortIcon = active ? SORT_ICONS[sort.direction] : IconArrowsSort;

  return (
    <FreeTable.Th
      aria-sort={ariaSortOf(sort, sortKey)}
      className={className}
      scope="col"
    >
      <UnstyledButton
        aria-label={`按${label}排序`}
        className={cx(styles.button, active && styles.active)}
        onClick={() => onSort(sortKey)}
        type="button"
      >
        {label}
        <SortIcon
          aria-hidden="true"
          className={styles.icon}
          size={13}
          stroke={1.9}
        />
      </UnstyledButton>
    </FreeTable.Th>
  );
};

export default SortableTh;
