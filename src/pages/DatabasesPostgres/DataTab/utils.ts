import type { DbRowsPage } from '../types';

/** 确认文案和请求始终使用点击时同一行的快照。 */
export const deletionOf = (page: Pick<DbRowsPage, 'columns' | 'rows' | 'rowIds'>, index: number) => {
  const rowId = page.rowIds[index];
  const cells = page.rows.at(index);

  return rowId && cells ? { cells, columns: page.columns, rowId } : null;
};
