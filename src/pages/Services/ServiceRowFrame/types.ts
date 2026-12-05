/**
 * 服务表格行外壳的 props。
 *
 * 「登记服务」与「运行时条目」共用同一套表格行：主行四个单元格（名称 / 描述 / 端口 / 操作），
 * 日志面板、部署结果、检查项徽标等续行内容由调用方通过 `children` 传入跨列续行。
 */

import type { ReactNode } from 'react';

export type ServiceRowFrameProps = {
  /** 行的 a11y 名称（服务名 / 条目名） */
  label: string;
  /** 行标题 */
  title: string;
  /** 标题外链：给了就渲染成新标签页打开的链接 */
  href?: string | null;
  /** 名称旁的小标记与状态徽标（开机自启、运行时、运行态） */
  badges?: ReactNode;
  /** 右侧操作按钮 */
  actions?: ReactNode;
  /** 说明文案 */
  description: ReactNode;
  /** 端口串；空串不渲染 */
  ports?: string;
  /** 跨列续行：部署结果、日志面板、检查项徽标 */
  children?: ReactNode;
};
