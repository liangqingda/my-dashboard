/**
 * 分组标题：网格分组段、表格分组行与列表分组段共用同一套标题外观（对齐 macOS 访达的分组段）。
 * 整行可点切换展开 / 收起，箭头随状态旋转；段 / 行的容器、底色与内边距由调用方各自给。
 * 文件页与服务页都从这里取，不另写一份标题。
 */

import type { MouseEvent } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { GroupHeaderProps } from './types';

import styles from './index.scss';

const GroupHeader = ({
  collapsed,
  label,
  onToggle,
}: GroupHeaderProps) => {
  /** 停掉冒泡：外层分组行也绑了同一个切换，避免点标题触发两次 */
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggle();
  };

  return (
    <UnstyledButton className={styles.header} onClick={handleClick} type="button">
      <IconChevronRight
        className={cx(styles.chevron, !collapsed && styles.chevronOpen)}
        size={14}
        stroke={1.8}
      />
      <span className={styles.label}>{label}</span>
    </UnstyledButton>
  );
};

export default GroupHeader;
