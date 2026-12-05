/**
 * 服务行外壳的 props。
 *
 * 「登记服务」与「运行时条目」共用同一套行布局，行内放什么由调用方通过插槽给。
 */

import type { ReactNode } from 'react';

import type { RowTag } from '../types';

export type ServiceRowFrameProps = {
  /** 行的 a11y 名称（服务名 / 条目名） */
  label: string;
  /** 行标题 */
  title: string;
  /** 标题外链：给了就渲染成新标签页打开的链接 */
  href?: string | null;
  /** 标题右侧的小标记与状态徽标（开机自启、运行时、运行态） */
  badges?: ReactNode;
  /** 右侧操作按钮 */
  actions?: ReactNode;
  /** 说明文案 */
  description: ReactNode;
  /** 端口标签，跟在标题右侧的标记后逐个渲染；空数组不渲染 */
  ports?: RowTag[];
  /** 检查项标签（入口层证书等），排在端口之后，与端口用竖线隔开 */
  checks?: RowTag[];
  /** 说明行以下的内容：部署结果、日志面板 */
  children?: ReactNode;
};
