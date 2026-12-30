import type { MantineColor } from '@mantine/core';

import type { ToolRun } from '@/contracts/tools';

/** 三种阶段的徽标：颜色是唯一差别，尺寸与变体同一档 */
export const STATUS_BADGES: Record<
  ToolRun['status'],
  { color: MantineColor; label: string }
> = {
  running: { color: 'blue', label: '进行中' },
  success: { color: 'teal', label: '成功' },
  failed: { color: 'red', label: '失败' },
};

/** 多久算「指针还贴着底部」：日志是持续追加的，滚上去看历史时不许被拽回底部 */
export const STICK_THRESHOLD_PX = 24;
