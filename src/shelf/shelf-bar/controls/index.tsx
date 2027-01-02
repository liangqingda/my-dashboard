/**
 * 右下角控制组：最下永远是展开 / 收起开关。
 * 其余按钮平时整颗压在开关正后方，指针落到开关那颗上，才沿槽位从开关背后弹出来。
 * 以后再加控件只往这一列里塞，槽位按距离开关从下往上排。
 *
 * 指针压到列内任意一颗按钮本体上，整列可见按钮就抬到实体不透明；相邻两颗之间的空隙由命中区
 * 各外扩半格接住，从一颗滑到另一颗不会掉，展开时预留出来的空白区不亮；
 * 收起的编辑 / 清空只由压着它们的那一颗（最下面的开关）带出来，hover 其余按钮不弹；
 * 单颗 hover / 激活再走更实的一档。
 *
 * 「回到顶部」是这一列里唯一的常驻实体：页面内容滚过一段距离才出现，出现后不压常态低透明度、
 * 不随置物架一起虚化，也从不收进开关背后；弹出的按钮从开关背后往上钻时把它顶上去。
 */

import { useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';
import {
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconInbox,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react';

import { usePageBackToTop } from '@/hooks/usePageBackToTop';
import { SHELF_TOGGLE_KEY } from '@/utils/global-shortcuts';

import { SHELF_Z_INDEX } from '../../constants';

import type { ShelfControlsProps } from './types';

import styles from './index.scss';

const TOGGLE_ICON_SIZE = 18;
const EDIT_ICON_SIZE = 17;
const CLEAR_ICON_SIZE = 17;
const BACK_TO_TOP_ICON_SIZE = 17;

/** 槽位按距离开关从下往上排：清空贴着开关，编辑在它上面 */
const CLEAR_SLOT = 1;
const EDIT_SLOT = 2;

const ShelfControls = ({
  count,
  dim,
  editing,
  empty,
  hidden,
  open,
  onClear,
  onEditToggle,
  onToggle,
}: ShelfControlsProps) => {
  const { backToTop, visible: backToTopVisible } = usePageBackToTop();
  /** 收起的按钮是否弹出：由指针落点决定，整列离开才收回 */
  const [revealed, setRevealed] = useState(false);
  /** 指针是否压在某颗可见按钮上：相邻按钮之间的空隙算在内，展开时预留的空白区不亮 */
  const [hovered, setHovered] = useState(false);
  /** 弹出时把回到顶部顶上去：弹出的按钮有几颗就顶几格（编辑在最上面，正好顶到它之上） */
  const pushSlots = open && (revealed || editing) ? EDIT_SLOT : 0;

  /**
   * 两件事分开判：
   * 明显化——指针落到列内任意一颗可见按钮本体上（相邻两颗的空隙算在它们身上），
   * 整列抬到实体不透明；展开时预留的空白区不亮。
   * 弹出——只认收起按钮压着的那一颗（最下面的开关）：回到顶部、已弹出的按钮各干各的事，
   * 落上去不该顺手把收起的编辑 / 清空叫出来。弹出来以后就不再看来路，指针移到弹出的按钮上
   * 也得留着，整列离开才收回。
   * 这一列收起着时也照样记：点开关展开的那一刻指针就在开关上，按钮直接跟着出来。
   */
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { target } = event;

    if (!(target instanceof Element)) {
      return;
    }

    const control = target.closest(`.${styles.shelfControl}`);

    setHovered(control !== null);

    if (revealed || editing) {
      return;
    }

    // 收起按钮压在开关背后，只有开关算弹出入口；其余按钮（含回到顶部）落上去只明显化
    if (!control?.hasAttribute('data-shelf-anchor')) {
      return;
    }

    setRevealed(true);
  };

  /** 整列离开才收回：指针在按钮之间的空隙里移动时不断，才能从开关一路滑到弹出的按钮上 */
  const handlePointerLeave = () => {
    setRevealed(false);
    setHovered(false);
  };

  /** tip 末尾的键位标注：与全站快捷键同读一份登记，改键位不会留下「按得动、tip 还是旧的」 */
  const toggleKeyTip = SHELF_TOGGLE_KEY.toUpperCase();

  let toggleLabel = '展开置物架';
  let toggleTip = `展开置物架（${toggleKeyTip}）`;

  if (empty) {
    toggleLabel = '还没有收起的窗口';
    toggleTip = toggleLabel;
  } else if (open) {
    toggleLabel = '收起置物架';
    toggleTip = `收起置物架（${toggleKeyTip}）`;
  }

  const ToggleIcon = open ? IconChevronDown : IconInbox;

  return (
    <div
      className={styles.shelfControls}
      data-controls-hidden={hidden ? 'true' : undefined}
      data-controls-hovered={hovered ? 'true' : undefined}
      data-controls-open={open ? 'true' : undefined}
      data-controls-pinned={editing ? 'true' : undefined}
      data-controls-revealed={revealed ? 'true' : undefined}
      data-shelf-dim={dim ? 'true' : undefined}
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
      style={
        {
          '--shelf-control-push': String(pushSlots),
          zIndex: SHELF_Z_INDEX,
        } as CSSProperties
      }
    >
      {open ? (
        <>
          <Tooltip
            label={editing ? '完成编辑' : '编辑置物架'}
            position="left"
            transitionProps={{ duration: 80 }}
            withArrow
          >
            <UnstyledButton
              aria-label={editing ? '完成编辑' : '编辑置物架'}
              aria-pressed={editing}
              className={styles.shelfControl}
              data-active={editing ? 'true' : undefined}
              data-stacked="true"
              onClick={onEditToggle}
              style={{ '--shelf-control-slot': EDIT_SLOT }}
            >
              {editing ? (
                <IconCheck size={EDIT_ICON_SIZE} stroke={1.8} />
              ) : (
                <IconPencil size={EDIT_ICON_SIZE} stroke={1.8} />
              )}
            </UnstyledButton>
          </Tooltip>
          <Tooltip
            label="清空置物架"
            position="left"
            transitionProps={{ duration: 80 }}
            withArrow
          >
            <UnstyledButton
              aria-label="清空置物架"
              className={styles.shelfControl}
              data-danger="true"
              data-stacked="true"
              onClick={onClear}
              style={{ '--shelf-control-slot': CLEAR_SLOT }}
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
            className={styles.shelfControl}
            data-shelf-solid="true"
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
          aria-label={empty ? '置物架为空' : toggleLabel}
          className={styles.shelfControl}
          data-shelf-anchor="true"
          disabled={empty}
          onClick={onToggle}
        >
          <ToggleIcon size={TOGGLE_ICON_SIZE} stroke={1.8} />
          {!empty ? (
            <span aria-hidden="true" className={styles.shelfToggleCount}>
              {count}
            </span>
          ) : null}
        </UnstyledButton>
      </Tooltip>
    </div>
  );
};

export default ShelfControls;
