/**
 * 右下角控制组：最下永远是展开 / 收起开关。
 * 其余按钮平时整颗压在开关正后方，指针落进这一列，才沿槽位从开关背后弹出来。
 * 以后再加控件只往这一列里塞，槽位按距离开关从下往上排。
 *
 * 「回到顶部」是这一列里唯一的例外：页面内容滚过一段距离才出现，出现后常驻实体——
 * 不压成常态低透明度（不随程序坞一起虚化），也从不收进开关背后；弹出的按钮从开关背后
 * 往上钻时把它顶上去。指针落在它自己身上不算「要弹出收起的按钮」，不触发那一下。
 */

import { useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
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

/** 常驻实体的标记：样式上不虚化，指针判定上也把它的落点排除在「弹出」之外 */
const SOLID_CONTROL_SELECTOR = '[data-dock-solid="true"]';

/** 槽位按距离开关从下往上排：清空贴着开关，编辑在它上面 */
const CLEAR_SLOT = 1;
const EDIT_SLOT = 2;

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
  /** 收起的按钮是否弹出：由指针落点决定，整列离开才收回 */
  const [revealed, setRevealed] = useState(false);
  /** 弹出时把回到顶部顶上去：弹出的按钮有几颗就顶几格（编辑在最上面，正好顶到它之上） */
  const pushSlots = open && (revealed || editing) ? EDIT_SLOT : 0;

  /**
   * 指针落进这一列就弹出收起的按钮；落在「回到顶部」自己身上不算——
   * 它常驻，不该顺手把别的按钮叫出来（真要弹，指针往开关那边移一下就行）。
   * 这一列收起着时也照样记：点开关展开的那一刻，指针本来就在这一列里，按钮直接跟着出来。
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (revealed || editing) {
      return;
    }

    if (
      event.target instanceof Element &&
      event.target.closest(SOLID_CONTROL_SELECTOR) !== null
    ) {
      return;
    }

    setRevealed(true);
  };

  /** 整列离开才收回：指针在按钮之间的空隙里移动时不断，才能从开关一路滑到弹出的按钮上 */
  const handlePointerLeave = () => {
    setRevealed(false);
  };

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
      data-controls-open={open ? 'true' : undefined}
      data-controls-pinned={editing ? 'true' : undefined}
      data-controls-revealed={revealed ? 'true' : undefined}
      data-dock-dim={dim ? 'true' : undefined}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      style={
        {
          '--dock-control-push': String(pushSlots),
          zIndex: DOCK_Z_INDEX,
        } as CSSProperties
      }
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
              style={{ '--dock-control-slot': EDIT_SLOT }}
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
              style={{ '--dock-control-slot': CLEAR_SLOT }}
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
