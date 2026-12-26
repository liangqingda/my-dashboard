import type { ReactNode } from 'react';

export type GroupTilesProps = {
  /** 瓦片网格的类名：列宽基准与间距仍由 `CollectionGrid` 的 `.tileGrid` 给，这里不另写一套排布 */
  gridClassName: string;
  /** 段内条目数：只用于展开条上那句「共 N 条」 */
  count: number;
  /** 计数单位（「篇」「条」）：与段内文件夹的计数同一档 */
  unit: string;
  /** 最多先摊几行：超过就裁切 + 渐隐 + 展开条，默认 2 行 */
  rowLimit?: number;
  children?: ReactNode;
};
