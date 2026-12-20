/**
 * 结果表格：数据视图与 SQL 台共用的一份列 / 行渲染。
 *
 * 只画表格：分页、筛选、取数都在调用方；可排序时给 `sort` / `onSort`，
 * 不给就只是普通表头（SQL 台的结果不重排）。列宽按内容算，见 `planColumnWidths`。
 */

import type { ReactNode } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import type { SortState } from '@/hooks/useTableSort';

import type { DbCell, DbResultColumn } from '../types';
import { cellText, planColumnWidths } from '../utils';

import styles from './index.scss';

/** 操作列在宽度里占的字符数：两颗图标按钮 + 内边距 */
const ACTION_CHARS = 6;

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

  return <FreeTruncatedText ellipsis="end" lines={2} text={cellText(cell)} />;
};

const RowsTable = ({
  actions,
  columns,
  emptyMessage,
  onSort,
  rows,
  sort,
}: RowsTableProps) => {
  const plan = planColumnWidths(columns, rows, actions ? ACTION_CHARS : undefined);

  return (
    <FreeTable style={{ minWidth: plan.minWidth }} tabularNums>
      <colgroup>
        {plan.widths.map((width, columnIndex) => {
          // 与表头 / 单元格同一套列身份：列名 + 位置（结果列允许重名）；末位是操作列
          const columnKey = columns[columnIndex]
            ? `${columns[columnIndex].name}-${columnIndex}`
            : 'actions';

          return <col key={columnKey} style={width === null ? undefined : { width }} />;
        })}
      </colgroup>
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
          {actions ? <FreeTable.ActionTh scope="col">操作</FreeTable.ActionTh> : null}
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
                    <FreeTable.Td key={cellKey}>{renderCell(row[columnIndex] ?? null)}</FreeTable.Td>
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
