/**
 * 状态徽标组件的 props。
 */

import type { PillView } from '../types';

export type ServiceStatusPillProps = {
  /** 徽标内容与色系：服务行用 `deriveStatusView` 推导，运行时条目各给一份 */
  view: PillView;
  /** 额外类名 */
  className?: string;
  /** 紧凑模式：与小标签（如"开机自启"）同行时使用 */
  compact?: boolean;
};
