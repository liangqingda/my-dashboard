/**
 * 分组标题：网格分组段、表格分组行与列表分组段共用同一套标题外观（对齐 macOS 访达的分组段）。
 *
 * 两档：段名是纯文字时，整行（箭头 + 段名 + 条数）是一枚按钮，点哪儿都折叠；
 * 段名自带可点控件时（`labelInteractive`，如程序坞页那条能跳转的路径）不能再把段名包进按钮里
 * ——按钮里套按钮 / 链接不合法，于是整行降级成 `div`：点这一行（段名那一块之外的任何地方）照旧折叠，
 * 段名那一块由可点控件自己接住点击（`PathTrail` 连分隔符与段间空隙一起停住冒泡），点路径跳它自己的去处。
 * 箭头那颗仍是带 `aria-expanded` 的按钮。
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
  /**
   * 停掉冒泡：外层分组行（表格的段头行）也绑了同一个切换，避免点标题触发两次。
   * 两种形态共用：按钮那一行、以及段名自带可点段时的那一行（`div`）。
   */
  const handleClick = (event: MouseEvent<HTMLElement>) => {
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

  /**
   * 段名里自带可点段：整行不再是按钮（按钮里套按钮不合法），但点段名之外的这一行照旧折叠——
   * 箭头那颗仍是按钮、带展开态；段名那一块由可点控件自己接住（见 `PathTrail`），点路径不会顺手折叠。
   */
  if (labelInteractive) {
    return (
      <div className={cx(styles.header, styles.row)} onClick={handleClick}>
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
