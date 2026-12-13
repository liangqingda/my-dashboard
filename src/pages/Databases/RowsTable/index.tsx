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

/** 每一列的最小宽度（rem）：列多时让表格横向滚，而不是把每列压到看不清 */
const MIN_COLUMN_WIDTH_REM = 8;

/**
 * 类型档 → 固定列宽。`table-layout: fixed` 下写了宽度的列按值走，没写的列平分剩余：
 * 布尔 / 数字 / 时间各给一档 rem，文本列不定宽，由剩余宽度撑开，长文案交 FreeTruncatedText
 * 尾部省略 + hover tip。时间列必须给足：ISO 时间戳 24 个字符，百分比列宽在宽屏上仍会截断。
 */
const WIDTH_TIER: Partial<
  Record<string, 'boolWidth' | 'numWidth' | 'timeWidth'>
> = {
  bool: 'boolWidth',
  int2: 'numWidth',
  int4: 'numWidth',
  int8: 'numWidth',
  numeric: 'numWidth',
  float4: 'numWidth',
  float8: 'numWidth',
  money: 'numWidth',
  oid: 'numWidth',
  date: 'timeWidth',
  timestamp: 'timeWidth',
  timestamptz: 'timeWidth',
  timetz: 'timeWidth',
  interval: 'timeWidth',
};

/** 列类型（`pg_type.typname`）→ 宽度档类名；认不出就走文本列、吸收剩余 */
const widthClassOf = (type: string): string | undefined => {
  const tier = WIDTH_TIER[type];

  return tier === undefined ? undefined : styles[tier];
};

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
}: RowsTableProps) => (
  <FreeTable
    className={styles.table}
    style={{ minWidth: `${columns.length * MIN_COLUMN_WIDTH_REM}rem` }}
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

export default RowsTable;
