import type { ReactNode } from 'react';

/** 表格编辑网格能力桥的入参 */
export type TableEditableProviderProps = {
  /** 是否编辑输入网格：决定单元格要不要包两行 clamp 容器 */
  editable: boolean;
  /** 表格节点 */
  children: ReactNode;
};
