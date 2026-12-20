import { TableEditableContext } from '@/tables/context';
import type { TableEditableProviderProps } from '@/tables/types';

/** 把 `editable` 交给表格单元格：编辑网格不包两行 clamp 容器，输入框原样排版 */
const TableEditableProvider = ({
  children,
  editable,
}: TableEditableProviderProps) => (
  <TableEditableContext value={editable}>{children}</TableEditableContext>
);

export default TableEditableProvider;
