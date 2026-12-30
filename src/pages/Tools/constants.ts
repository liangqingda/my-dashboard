import { IconDeviceMobile } from '@tabler/icons-react';
import type { TablerIcon } from '@tabler/icons-react';

import type { ToolGroupKey } from '@/contracts/tools';

/** 工具分组的展示名：注册表新增分组时在这里补标签 */
export const GROUP_LABELS: Record<ToolGroupKey, string> = {
  install: '安装到真机',
};

/** 工具分组在卡片左上角那枚图标：与分组一一对应，新增分组同时补这一条 */
export const GROUP_ICONS: Record<ToolGroupKey, TablerIcon> = {
  install: IconDeviceMobile,
};
