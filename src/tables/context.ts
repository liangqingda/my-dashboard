import { createContext } from 'react';

/**
 * 表格是不是编辑输入网格：`true` 时 `FreeTable.Td` 不包两行 clamp 容器，
 * 单元格里的输入框按自己的宽度占满单元格。展示型表格保持 `false`。
 */
export const TableEditableContext = createContext(false);
