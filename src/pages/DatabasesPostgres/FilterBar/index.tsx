/**
 * 数据视图的筛选条：列 + 方式 + 值，应用后交给调用方发起请求。
 *
 * 只维护「正在编辑的这一条」，生效的筛选由调用方持有；`为空 / 不为空` 这两档隐藏值输入框。
 */

import { useState } from 'react';
import { Button, Group, Select } from '@mantine/core';

import FreeInput from '@/components/fields/FreeInput';

import { FILTER_OPERATORS, NULL_OPERATORS } from '../constants';
import type { DbFilterOperator, DbResultColumn, DbRowFilter } from '../types';

import styles from './index.scss';

type FilterBarProps = {
  /** 当前表的列 */
  columns: DbResultColumn[];
  /** 已生效的筛选：有值时出现「清除」 */
  filter: DbRowFilter | null;
  /** 应用 / 清除 */
  onApply: (filter: DbRowFilter | null) => void;
};

const FilterBar = ({ columns, filter, onApply }: FilterBarProps) => {
  const [column, setColumn] = useState<string | null>(null);
  const [operator, setOperator] = useState<DbFilterOperator>('eq');
  const [value, setValue] = useState('');

  const needsValue = !NULL_OPERATORS.includes(operator);
  const columnOptions = columns.map((item) => item.name);

  const apply = () => {
    if (!column) {
      return;
    }

    onApply({ column, operator, value: needsValue ? value : '' });
  };

  const clear = () => {
    setValue('');
    onApply(null);
  };

  return (
    <Group className={styles.bar} gap={8} wrap="nowrap">
      <Select
        allowDeselect
        aria-label="筛选列"
        data={columnOptions}
        onChange={(next) => setColumn(next)}
        placeholder="筛选列"
        size="xs"
        value={column}
        w={140}
      />
      <Select
        allowDeselect={false}
        aria-label="筛选方式"
        data={FILTER_OPERATORS.map((item) => ({
          label: item.label,
          value: item.value,
        }))}
        onChange={(next) => {
          if (next) {
            setOperator(next);
          }
        }}
        size="xs"
        value={operator}
        w={104}
      />
      {needsValue ? (
        <FreeInput
          ariaLabel="筛选值"
          onChange={setValue}
          placeholder="值"
          value={value}
          width={160}
        />
      ) : null}
      <Button disabled={!column} onClick={apply} size="xs" variant="default">
        应用
      </Button>
      {filter ? (
        <Button onClick={clear} size="xs" variant="subtle">
          清除
        </Button>
      ) : null}
    </Group>
  );
};

export default FilterBar;
