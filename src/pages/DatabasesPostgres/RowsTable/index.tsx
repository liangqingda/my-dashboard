/**
 * 结果表格：数据视图与 SQL 台共用的一份列 / 行渲染。
 *
 * 只画表格：分页、筛选、取数都在调用方；可排序时给 `sort` / `onSort`，
 * 不给就只是普通表头（SQL 台的结果不重排）。
 */

import type { ReactNode } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import type { SortState } from '@/hooks/useTableSort';

import type { DbCell, DbResultColumn } from '../types';
import { cellText } from '../utils';

import styles from './index.scss';

/** 认不出类型的文本列：列宽吸收剩余，min-width 底线给这一档 */
const TEXT_MIN_REM = 8;

/** 操作列在表格最小宽度里占的一份 */
const ACTION_MIN_REM = 4.5;

/**
 * 类型档 → 宽度口径：`className` 负责 `table-layout: fixed` 下的列宽（宽屏按它分配），
 * `minRem` 负责表格最小宽度（窄屏的底线）。两份同源：对不上会出现「类宽给够了、
 * min-width 还按 8rem 算」的偏差，表格宁可横向滚也不把列压到看不清。
 */
const WIDTH_TIER: Record<
  string,
  { className: 'boolWidth' | 'numWidth' | 'timeWidth'; minRem: number } | undefined
> = {
  bool: { className: 'boolWidth', minRem: 4.5 },
  int2: { className: 'numWidth', minRem: 7.5 },
  int4: { className: 'numWidth', minRem: 7.5 },
  int8: { className: 'numWidth', minRem: 7.5 },
  numeric: { className: 'numWidth', minRem: 7.5 },
  float4: { className: 'numWidth', minRem: 7.5 },
  float8: { className: 'numWidth', minRem: 7.5 },
  money: { className: 'numWidth', minRem: 7.5 },
  oid: { className: 'numWidth', minRem: 7.5 },
  date: { className: 'timeWidth', minRem: 16 },
  timestamp: { className: 'timeWidth', minRem: 16 },
  timestamptz: { className: 'timeWidth', minRem: 16 },
  timetz: { className: 'timeWidth', minRem: 16 },
  interval: { className: 'timeWidth', minRem: 16 },
};

/** 列类型（`pg_type.typname`）→ 宽度档类名；认不出就走文本列、吸收剩余 */
const widthClassOf = (type: string): string | undefined => {
  const tier = WIDTH_TIER[type];

  return tier === undefined ? undefined : styles[tier.className];
};

/** 单列的最小宽度（rem）：表格总 min-width 按列求和，窄屏触发横向滚动 */
const minRemOf = (type: string): number => WIDTH_TIER[type]?.minRem ?? TEXT_MIN_REM;

type RowsTableProps = {
  /** 列 */
  columns: DbResultColumn[];
  /** 行 */
  rows: DbCell[][];
  /** 当前排序；与 `onSort` 一起给才出现可排序表头 */
  sort?: SortState<string>;
  /** 点列标题排序 */
  onSort?: (key: string) => void;
  /** 没有行时的说明 */
  emptyMessage: string;
  /** 行操作列：给了就在右侧多一列（改 / 删），入参是行下标 */
  actions?: (rowIndex: number) => ReactNode;
};

/** 空值单独成态：NULL 与空串在数据库里不是一回事，不能都渲染成空白 */
const renderCell = (cell: DbCell) => {
  if (cell === null) {
    return <span className={styles.null}>NULL</span>;
  }

  return <FreeTruncatedText ellipsis="end" text={cellText(cell)} />;
};

const RowsTable = ({
  actions,
  columns,
  emptyMessage,
  onSort,
  rows,
  sort,
}: RowsTableProps) => {
  /** 表格总最小宽度：列的 minRem 求和 + 操作列一份；窄于它就横向滚，不压列 */
  const minWidthRem =
    columns.reduce((sum, column) => sum + minRemOf(column.type), 0) +
    (actions ? ACTION_MIN_REM : 0);

  return (
    <FreeTable
      className={styles.table}
      style={{ minWidth: `${minWidthRem}rem` }}
      tabularNums
    >
      <FreeTable.Thead>
        <FreeTable.Tr>
          {columns.map((column, index) => {
            // 结果列允许重名（select a.id, b.id），位置才是列身份
            const columnKey = `${column.name}-${index}`;

            return sort && onSort ? (
              <SortableTh
                className={widthClassOf(column.type)}
                key={columnKey}
                label={column.name}
                onSort={onSort}
                sort={sort}
                sortKey={column.name}
              />
            ) : (
              <FreeTable.Th className={widthClassOf(column.type)} key={columnKey} scope="col">
                {column.name}
              </FreeTable.Th>
            );
          })}
          {actions ? (
            <FreeTable.ActionTh scope="col" style={{ width: '72px' }}>
              操作
            </FreeTable.ActionTh>
          ) : null}
        </FreeTable.Tr>
      </FreeTable.Thead>
      <FreeTable.Tbody>
        {rows.length === 0 ? (
          <FreeTable.Tr>
            <FreeTable.Td colSpan={Math.max(columns.length + (actions ? 1 : 0), 1)}>
              <FreeEmpty compact message={emptyMessage} />
            </FreeTable.Td>
          </FreeTable.Tr>
        ) : (
          rows.map((row, rowIndex) => {
            // 结果行没有主键：同一次查询内位置就是身份，换页时整份结果一起替换
            const rowKey = String(rowIndex);

            return (
              <FreeTable.Tr key={rowKey}>
                {columns.map((column, columnIndex) => {
                  // 与表头同一套列身份：列名 + 位置
                  const cellKey = `${column.name}-${columnIndex}`;

                  return (
                    <FreeTable.Td className={widthClassOf(column.type)} key={cellKey}>
                      {renderCell(row[columnIndex] ?? null)}
                    </FreeTable.Td>
                  );
                })}
                {actions ? (
                  <FreeTable.ActionTd>
                    <FreeTable.ActionGroup>{actions(rowIndex)}</FreeTable.ActionGroup>
                  </FreeTable.ActionTd>
                ) : null}
              </FreeTable.Tr>
            );
          })
        )}
      </FreeTable.Tbody>
    </FreeTable>
  );
};

export default RowsTable;
