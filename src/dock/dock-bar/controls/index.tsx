/**
 * 右下角控制组：最下永远是展开 / 收起开关。
 * 其余按钮平时整颗压在开关正后方，指针落到开关那颗上，才沿槽位从开关背后弹出来。
 * 以后再加控件只往这一列里塞，槽位按距离开关从下往上排。
 *
 * 指针落进整列就先把这一列所有可见按钮一起抬亮（不等到压到某一颗上）；单颗 hover /
 * 激活再走各自更实的一档。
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
import { DOCK_TOGGLE_KEY } from '@/utils/global-shortcuts';

import { DOCK_Z_INDEX } from '../../constants';

import type { DockControlsProps } from './types';

import styles from './index.scss';

const TOGGLE_ICON_SIZE = 18;
const EDIT_ICON_SIZE = 17;
const CLEAR_ICON_SIZE = 17;
const BACK_TO_TOP_ICON_SIZE = 17;

/**
 * 唯一的弹出入口：最下面那颗开关自己。这一列的间隙、常驻的回到顶部都不算，
 * 它们各有自己的事，落上去不该顺手把收起的按钮叫出来。
 */
const REVEAL_TRIGGER_SELECTOR = '[data-dock-toggle="true"]';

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
  /** 指针是否落在整列上：落进来就把这一列所有按钮一起抬亮，离开才回落 */
  const [hovered, setHovered] = useState(false);
  /** 弹出时把回到顶部顶上去：弹出的按钮有几颗就顶几格（编辑在最上面，正好顶到它之上） */
  const pushSlots = open && (revealed || editing) ? EDIT_SLOT : 0;

  /**
   * 只有最下面那颗开关算弹出入口：指针落在这一列的其它任何地方（间隙、常驻的回到顶部、
   * 已经弹出的按钮）都不弹。弹出来以后就不再看来路，指针移到弹出的按钮上也得留着，
   * 整列离开才收回。
   * 这一列收起着时也照样记：点开关展开的那一刻指针就在开关上，按钮直接跟着出来。
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (revealed || editing) {
      return;
    }

    const { target } = event;

    if (
      !(target instanceof Element) ||
      target.closest(REVEAL_TRIGGER_SELECTOR) === null
    ) {
      return;
    }

    setRevealed(true);
  };

  /** 整列离开才收回：指针在按钮之间的空隙里移动时不断，才能从开关一路滑到弹出的按钮上 */
  const handlePointerLeave = () => {
    setRevealed(false);
    setHovered(false);
  };

  /** 指针落进整列：先把这一列整体抬亮，落点再由 `handlePointerMove` 单独判是否弹出收起按钮 */
  const handlePointerEnter = () => {
    setHovered(true);
  };

  /** tip 末尾的键位标注：与全站快捷键同读一份登记，改键位不会留下「按得动、tip 还是旧的」 */
  const toggleKeyTip = DOCK_TOGGLE_KEY.toUpperCase();

  let toggleLabel = '展开程序坞';
  let toggleTip = `展开程序坞（${toggleKeyTip}）`;

  if (empty) {
    toggleLabel = '还没有收起的窗口';
    toggleTip = toggleLabel;
  } else if (open) {
    toggleLabel = '收起程序坞';
    toggleTip = `收起程序坞（${toggleKeyTip}）`;
  }

  const ToggleIcon = open ? IconChevronDown : IconApps;

  return (
    <div
      className={styles.dockControls}
      data-controls-hidden={hidden ? 'true' : undefined}
      data-controls-hovered={hovered ? 'true' : undefined}
      data-controls-open={open ? 'true' : undefined}
      data-controls-pinned={editing ? 'true' : undefined}
      data-controls-revealed={revealed ? 'true' : undefined}
      data-dock-dim={dim ? 'true' : undefined}
      onPointerEnter={handlePointerEnter}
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
              data-danger="true"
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
        label={toggleTip}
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
