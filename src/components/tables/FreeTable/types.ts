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
   * 编辑网格：单元格里是输入框（笔记块编辑器），不包两行 clamp 容器，
   * 输入框按自己的宽度撑满单元格。展示型表格不要传。
   */
  editable?: boolean;
  /**
   * 段头吸顶：分组表里每个 `GroupBody` 的第一行（段头行）滚动时停在表头下沿，
   * 直到下一个组体的段头滚上来接替。只对分组表有意义，平铺表不用传。
   */
  stickyGroups?: boolean;
  /** 内部滚动视口的 ref：页面要主动重置滚动位置（如切筛选后回到顶部）时传 */
  viewportRef?: Ref<HTMLDivElement>;
  /**
   * 已有内容再取数：表格上盖一层全站加载遮罩（`LoadingMask`），旧行留在下面。
   * 首屏还没有行时不要传它——那种情况在表体里铺 `FreeTable.SkeletonRows`。
   */
  loading?: boolean;
};

/** 首屏骨架行的入参：列数跟着表格当前列数走 */
export type FreeTableSkeletonProps = {
  /** 当前表格的列数（分组表给分组合并列之后的列数） */
  columns: number;
  /** 骨架行数：默认铺满一屏（6 行） */
  rows?: number;
};
