import { IconDeviceMobile } from '@tabler/icons-react';
import type { TablerIcon } from '@tabler/icons-react';
import type { MantineColor } from '@mantine/core';

import type { ToolGroupKey, ToolRunStatus } from '@/contracts/tools';

/** 工具分组的展示名：注册表新增分组时在这里补标签 */
export const GROUP_LABELS: Record<ToolGroupKey, string> = {
  install: '安装到真机',
};

/** 工具分组在卡片左上角那枚图标：与分组一一对应，新增分组同时补这一条 */
export const GROUP_ICONS: Record<ToolGroupKey, TablerIcon> = {
  install: IconDeviceMobile,
};

/**
 * 运行阶段的徽标：卡片上的「最近安装」与日志弹窗头部共用这一份。
 * 三种阶段只差颜色，尺寸与变体同一档（浅底深字）。
 */
export const STATUS_BADGES: Record<
  ToolRunStatus,
  { color: MantineColor; label: string }
> = {
  running: { color: 'gray', label: '进行中' },
  success: { color: 'teal', label: '成功' },
  failed: { color: 'red', label: '失败' },
};

/**
 * 钥匙串密码不对 / 没给时后端回的业务码：页面据此把原因留在授权窗里就地重输，
 * 而不是当成「安装没触发」弹走。与后端 `server/tools/tools.ts` 的同名常量是一对，改一边要一起改。
 */
export const KEYCHAIN_PASSWORD_CODE = 'KEYCHAIN_PASSWORD';
