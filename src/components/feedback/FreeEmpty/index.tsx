/**
 * 全站唯一的「没有数据」空态：图标 + 一行说明文案，需要操作（去加一条 / 清除筛选）
 * 时在 `action` 里放按钮。
 *
 * 表格空行、列表空列、网格空目录都从这里取：图标档位、居中布局、文案字色与间距
 * 全站一份，业务不再各写一个 `<p>` 空态或自画空壳。读取失败 / 加载中不走这里——
 * 空可能是失败的结果，不能当成「没有数据」的结论，那两类由页面自己给 Alert / Skeleton。
 */

import type { ComponentType } from 'react';
import { IconInboxOff, IconSearchOff } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { FreeEmptyIcon, FreeEmptyProps } from './types';

import styles from './index.scss';

/** 内置图标档位：`inbox` 通用空表 / 空目录；`searchOff` 筛选后一个都没命中 */
export const FREE_EMPTY_ICONS = {
  inbox: IconInboxOff,
  searchOff: IconSearchOff,
} as const;

/** 空态图标：尺寸与描边在组件内统一给，调用方只传档位或自定义图标 */
const FreeEmptyIcon = ({
  icon,
  compact = false,
}: {
  icon: FreeEmptyIcon;
  compact?: boolean;
}) => {
  const Source: ComponentType<{
    className?: string;
    size: number;
    stroke: number;
  }> = typeof icon === 'string' ? FREE_EMPTY_ICONS[icon] : icon;

  return <Source className={styles.icon} size={compact ? 20 : 26} stroke={1.6} />;
};

/** 空态本体：`message` 是主说明；`description` 给一行更轻的补充；`action` 挂就近操作按钮 */
const FreeEmpty = ({
  icon = 'inbox',
  message,
  description,
  action,
  compact = false,
  className,
}: FreeEmptyProps) => (
  <div className={cx(styles.empty, compact && styles.compact, className)}>
    <FreeEmptyIcon compact={compact} icon={icon} />
    <p className={styles.message}>{message}</p>
    {description !== undefined ? (
      <p className={styles.description}>{description}</p>
    ) : null}
    {action !== undefined ? <div className={styles.action}>{action}</div> : null}
  </div>
);

export default FreeEmpty;
