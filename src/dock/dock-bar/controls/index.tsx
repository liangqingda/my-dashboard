/**
 * 右下角控制组：最下永远是展开 / 收起开关。
 * 其余按钮平时整颗压在开关正后方，指针进到这一列或聚焦到它，才沿槽位从开关背后弹出来。
 * 以后再加控件只往这一列里塞，槽位按距离开关从下往上排。
 *
 * 「回到顶部」是这一列里唯一的例外：页面内容滚过一段距离才出现，出现后常驻实体——
 * 不压成常态低透明度（不随程序坞一起虚化），也不收进开关背后；它在场时其余按钮整体上移一格。
 */

import { Tooltip, UnstyledButton } from '@mantine/core';
import {
  IconApps,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react';

import { usePageBackToTop } from '@/hooks/usePageBackToTop';

import { DOCK_Z_INDEX } from '../../constants';

import type { DockControlsProps } from './types';

import styles from './index.scss';

const TOGGLE_ICON_SIZE = 18;
const EDIT_ICON_SIZE = 17;
const CLEAR_ICON_SIZE = 17;
const BACK_TO_TOP_ICON_SIZE = 17;

/**
 * 槽位按距离开关从下往上排：回到顶部常驻贴开关（不收），清空在它上面，编辑再上。
 * 回到顶部随滚动才出现，它不在场时后两颗整体下移一格，仍贴着开关收进去。
 */
const CLEAR_BASE_SLOT = 1;
const EDIT_BASE_SLOT = 2;

const DockControls = ({
  count,
  dim,
  editing,
  empty,
  hidden,
  open,
  onClear,
  onEditToggle,
  onToggle,
}: DockControlsProps) => {
  const { backToTop, visible: backToTopVisible } = usePageBackToTop();
  /** 回到顶部占一格：它在场时，展开后的两颗按钮整体上移一格，仍贴着开关收起 */
  const slotShift = backToTopVisible ? 1 : 0;

  let toggleLabel = '展开程序坞';

  if (empty) {
    toggleLabel = '还没有收起的窗口';
  } else if (open) {
    toggleLabel = '收起程序坞';
  }

  const ToggleIcon = open ? IconChevronDown : IconApps;

  return (
    <div
      className={styles.dockControls}
      data-controls-hidden={hidden ? 'true' : undefined}
      data-controls-pinned={editing ? 'true' : undefined}
      data-dock-dim={dim ? 'true' : undefined}
      style={{ zIndex: DOCK_Z_INDEX }}
    >
      {open ? (
        <>
          <Tooltip
            label={editing ? '完成编辑' : '编辑程序坞'}
            position="left"
            transitionProps={{ duration: 80 }}
            withArrow
          >
            <UnstyledButton
              aria-label={editing ? '完成编辑' : '编辑程序坞'}
              aria-pressed={editing}
              className={styles.dockControl}
              data-active={editing ? 'true' : undefined}
              data-stacked="true"
              onClick={onEditToggle}
              style={{ '--dock-control-slot': EDIT_BASE_SLOT + slotShift }}
            >
              {editing ? (
                <IconCheck size={EDIT_ICON_SIZE} stroke={1.8} />
              ) : (
                <IconPencil size={EDIT_ICON_SIZE} stroke={1.8} />
              )}
            </UnstyledButton>
          </Tooltip>
          <Tooltip
            label="清空程序坞"
            position="left"
            transitionProps={{ duration: 80 }}
            withArrow
          >
            <UnstyledButton
              aria-label="清空程序坞"
              className={styles.dockControl}
              data-stacked="true"
              onClick={onClear}
              style={{ '--dock-control-slot': CLEAR_BASE_SLOT + slotShift }}
            >
              <IconTrash size={CLEAR_ICON_SIZE} stroke={1.8} />
            </UnstyledButton>
          </Tooltip>
        </>
      ) : null}
      {backToTopVisible ? (
        <Tooltip
          label="回到顶部"
          position="left"
          transitionProps={{ duration: 80 }}
          withArrow
        >
          <UnstyledButton
            aria-label="回到顶部"
            className={styles.dockControl}
            data-dock-solid="true"
            onClick={backToTop}
          >
            <IconArrowUp size={BACK_TO_TOP_ICON_SIZE} stroke={1.8} />
          </UnstyledButton>
        </Tooltip>
      ) : null}
      <Tooltip
        label={toggleLabel}
        position="left"
        transitionProps={{ duration: 80 }}
        withArrow
      >
        <UnstyledButton
          aria-expanded={open}
          aria-label={empty ? '程序坞为空' : toggleLabel}
          className={styles.dockControl}
          data-dock-anchor="true"
          data-dock-toggle="true"
          disabled={empty}
          onClick={onToggle}
        >
          <ToggleIcon size={TOGGLE_ICON_SIZE} stroke={1.8} />
          {!empty ? (
            <span aria-hidden="true" className={styles.dockToggleCount}>
              {count}
            </span>
          ) : null}
        </UnstyledButton>
      </Tooltip>
    </div>
  );
};

export default DockControls;
