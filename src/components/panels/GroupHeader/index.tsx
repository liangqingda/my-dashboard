/**
 * 分组标题：网格分组段、表格分组行与列表分组段共用同一套标题外观（对齐 macOS 访达的分组段）。
 *
 * 两档：段名是纯文字时，整行（箭头 + 段名 + 条数）是一枚按钮，点哪儿都折叠；
 * 段名自带可点控件时（`labelInteractive`，如程序坞页那条能跳转的路径）不能再把段名包进按钮里
 * ——按钮里套按钮 / 链接既不合法、点击也会被外层的折叠抢走，于是改成「左侧箭头一颗按钮 + 段名 + 条数」，
 * 折叠只归箭头那颗。
 *
 * 全站只此一份：文件页、服务页与两张笔记表格都从这里取，不另写一份标题。
 */

import type { MouseEvent } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { GroupHeaderProps } from './types';

import styles from './index.scss';

const GroupHeader = ({
  collapsed,
  count,
  label,
  labelInteractive = false,
  onToggle,
}: GroupHeaderProps) => {
  /** 停掉冒泡：外层分组行也绑了同一个切换，避免点标题触发两次 */
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggle();
  };

  const chevron = (
    <IconChevronRight
      className={cx(styles.chevron, !collapsed && styles.chevronOpen)}
      size={14}
      stroke={1.8}
    />
  );

  const countText =
    count === undefined ? null : <span className={styles.count}>({count})</span>;

  /** 段名里自带可点段：段名与条数留在按钮外面，折叠只给左侧箭头 */
  if (labelInteractive) {
    return (
      <div className={styles.header}>
        <UnstyledButton
          aria-expanded={!collapsed}
          aria-label={collapsed ? '展开这一组' : '收起这一组'}
          className={styles.toggle}
          onClick={handleClick}
          type="button"
        >
          {chevron}
        </UnstyledButton>
        <span className={styles.label}>{label}</span>
        {countText}
      </div>
    );
  }

  return (
    <UnstyledButton className={styles.header} onClick={handleClick} type="button">
      {chevron}
      <span className={styles.label}>{label}</span>
      {countText}
    </UnstyledButton>
  );
};

export default GroupHeader;
