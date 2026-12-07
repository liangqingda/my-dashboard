/**
 * 空态组件的入参：图标档位 / 文案 / 就近操作都在这一层锁口径，业务只补语义内容。
 */

import type { ComponentType, ReactNode } from 'react';

/** 内置图标档位：通用空表 / 空目录、筛选无命中 */
export type FreeEmptyIconName = 'inbox' | 'searchOff';

/** 空态图标的入参：内置档位名，或自定义图标组件（props 取 className / size / stroke） */
export type FreeEmptyIcon =
  | FreeEmptyIconName
  | ComponentType<{ className?: string; size: number; stroke: number }>;

/** 空态组件的入参 */
export type FreeEmptyProps = {
  /** 图标：内置 `inbox`（空表 / 空目录）/ `searchOff`（筛选无命中），或自定义图标；默认 `inbox` */
  icon?: FreeEmptyIcon;
  /** 主说明文案：一句话说清「为什么是空」 */
  message: string;
  /** 更轻的一行补充（怎么补上 / 来源在哪），不传则不占第二行 */
  description?: string;
  /** 就近操作区：去加一条、清除筛选这类按钮；不传则空态只做说明 */
  action?: ReactNode;
  /** 紧凑档：窄列 / 小容器里用，收紧上下内边距与图标尺寸 */
  compact?: boolean;
  /** 追加外观类名；布局 / 图标 / 字色由组件统一给 */
  className?: string;
};
