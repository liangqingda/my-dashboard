/**
 * 结果表格：数据视图与 SQL 台共用的一份列 / 行渲染。
 *
 * 只画表格：分页、筛选、取数都在调用方；可排序时给 `sort` / `onSort`，
 * 不给就只是普通表头（SQL 台的结果不重排）。
 */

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
};

/** 空值单独成态：NULL 与空串在数据库里不是一回事，不能都渲染成空白 */
const renderCell = (cell: DbCell) => {
  if (cell === null) {
    return <span className={styles.null}>NULL</span>;
  }

  return <FreeTruncatedText ellipsis="end" text={cellText(cell)} />;
};

const RowsTable = ({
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
              key={columnKey}
              label={column.name}
              onSort={onSort}
              sort={sort}
              sortKey={column.name}
            />
          ) : (
            <FreeTable.Th key={columnKey} scope="col">
              {column.name}
            </FreeTable.Th>
          );
        })}
      </FreeTable.Tr>
    </FreeTable.Thead>
    <FreeTable.Tbody>
      {rows.length === 0 ? (
        <FreeTable.Tr>
          <FreeTable.Td colSpan={Math.max(columns.length, 1)}>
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
                  <FreeTable.Td key={cellKey}>
                    {renderCell(row[columnIndex] ?? null)}
                  </FreeTable.Td>
                );
              })}
            </FreeTable.Tr>
          );
        })
      )}
    </FreeTable.Tbody>
  </FreeTable>
);

export default RowsTable;
