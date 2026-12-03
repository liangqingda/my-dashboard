/**
 * 占用排行弹窗的入参：档位、榜单与请求状态、关闭动作。
 * 状态与取数归 `useUsageTop`，这里只排版清单。
 */

import type { UsageTopItem, UsageTopKind } from '../types';

/** 弹窗入参 */
export type UsageTopModalProps = {
  /** 当前打开的档位；null 表示弹窗关闭 */
  kind: UsageTopKind | null;
  /** 从高到低排好的前 10 条；取数中为空数组 */
  items: UsageTopItem[];
  /** 取数进行中：正文盖加载遮罩 */
  loading: boolean;
  /** 取数失败原因；有值时正文展示错误条 */
  error: string | null;
  /** 关闭弹窗 */
  onClose: () => void;
};
