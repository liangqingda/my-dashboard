import type { ReactNode } from 'react';

export type GroupTilesProps = {
  /** 瓦片网格的类名（调用方那一份网格排布）：列宽基准与间距只有一份 */
  gridClassName: string;
  /** 段内条目数：只用于展开条上那句「共 N 条」 */
  count: number;
  /** 计数单位（「篇」「项」）：与段头的计数同一档 */
  unit: string;
  children?: ReactNode;
};
