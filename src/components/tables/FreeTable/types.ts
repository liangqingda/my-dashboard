/**
 * 基础表格的入参：透传 Mantine `Table` 的 props，另加项目自己的档位。
 */

import type { TableProps } from '@mantine/core';
import type { Ref } from 'react';

/** 基础表格的入参 */
export type FreeTableProps = TableProps & {
  /** 密排档：编辑器这类网格用，只收紧单元格内边距；外框 / 滚动由 `embedded` 决定 */
  compact?: boolean;
  /** 嵌入档：放在编辑器 / 详情正文里，不套圆角外框与内部滚动，表格跟着外层一起排 */
  embedded?: boolean;
  /**
   * 段头吸顶：分组表里每个 `GroupBody` 的第一行（段头行）滚动时停在表头下沿，
   * 直到下一个组体的段头滚上来接替。只对分组表有意义，平铺表不用传。
   */
  stickyGroups?: boolean;
  /** 内部滚动视口的 ref：页面要主动重置滚动位置（如切筛选后回到顶部）时传 */
  viewportRef?: Ref<HTMLDivElement>;
};
