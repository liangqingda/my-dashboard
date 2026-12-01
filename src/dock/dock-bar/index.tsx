/**
 * 程序坞条：底部悬浮的亮色毛玻璃盒子，macOS 式指针距离放大。
 *
 * 展开 / 收起记在 localStorage（`DOCK_OPEN_STORAGE_KEY`），刷新后按上次的展开态出现，
 * 没写过时仍是默认收起；收进新窗口自动展开、进出全屏临时收起 / 恢复也照常写回，
 * 所以存储里的值就是刷新前那一刻的展开态。
 * 由右下角那颗 `IconApps` 按钮从下方滑出 / 收起，收进新窗口时自动展开一次。
 * 展开后右下角多出编辑与清空两颗按钮：编辑模式点图标不再打开，而是直接从程序坞移除；
 * 清空按钮先弹二次确认（`ClearConfirm`），确认后才一次删掉全部条目。
 * 同一类窗口按种类分组摆在一起，组间画一道细线。打开 / 收起窗口的编排仍在 Provider 里。
 */

import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';
import { IconX } from '@tabler/icons-react';

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import {
  DOCK_EDGE_GAP,
  DOCK_ITEM_SIZE,
  DOCK_MAGNIFICATION,
  DOCK_OPEN_STORAGE_KEY,
  DOCK_Z_INDEX,
} from '../constants';
import { useDock } from '../hooks/useDock';
import { groupDockEntries } from '../utils/dock-groups';

import ClearConfirm from './clear-confirm';
import { DOCK_KIND_ICON } from './constants';
import Controls from './controls';
import { resetMagnification } from './reset-magnification';

import styles from './index.scss';

/** 放大影响范围：以图标边长为基准，指针离得越远越接近原尺寸 */
const MAGNIFY_REACH_RATIO = 2.4;

/** 程序坞条目 tip 文案：编辑态是移除；否则按「恢复 / 收起 / 打开」取动作前缀，保活后缀单独挂 */
const resolveEntryLabel = ({
  active,
  editActive,
  hovered,
  keptHint,
  title,
}: {
  active: boolean;
  editActive: boolean;
  hovered: boolean;
  keptHint: string;
  title: string;
}): string => {
  if (editActive) {
    return `从程序坞移除「${title}」`;
  }

  if (hovered) {
    return `恢复到「${title}」`;
  }

  return `${active ? '收起' : '打开'}「${title}」${keptHint}`;
};

const DockBar = () => {
  const {
    activeEntryId,
    clear,
    entries,
    fullscreenCount,
    hoverEntryId,
    nativeFullscreen,
    parkedEntryIds,
    receivingIds,
    remove,
    restore,
    warmEntryIds,
  } = useDock();
  const [open, setOpen] = useStoredState(DOCK_OPEN_STORAGE_KEY, FLAG_CODEC);
  const [editing, setEditing] = useState(false);
  /**
   * 清空确认窗开着：垃圾桶点下去先问一句，确认后才走 `clear`。
   * 开着时遮罩（1040）压住坞条与坞窗，别的移除入口点不到，所以坞变空只有本窗确认这一条路，
   * 开合就由它自己收口，不必再监听条目数。
   */
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const fullscreenRef = useRef(false);
  /** 进全屏前的展开态：退出后要恢复，而不是把程序坞一直收着 */
  const openBeforeFullscreenRef = useRef(false);
  const empty = entries.length === 0;
  const showing = open && !empty;
  const editActive = editing && showing;
  /** 原生全屏时整条让开；CSS 全屏进入时由下方 effect 自动收起，之后被收进新窗口再弹出时减淡 */
  const hidden = nativeFullscreen;
  const dimmed = !hidden && fullscreenCount > 0 && showing;
  const controlsHidden = nativeFullscreen || fullscreenCount > 0;
  const groups = groupDockEntries(entries);
  const reach = DOCK_ITEM_SIZE * MAGNIFY_REACH_RATIO;
  const strength = DOCK_MAGNIFICATION - 1;
  const iconSize = Math.max(20, Math.round(DOCK_ITEM_SIZE * 0.62));
  const dockStyle = {
    '--dock-gap': `${DOCK_EDGE_GAP}px`,
    '--dock-item-size': `${DOCK_ITEM_SIZE}px`,
    zIndex: DOCK_Z_INDEX,
  } as CSSProperties;

  /*
   * 收进新窗口时要先看得见虚位：下一帧自动展开，收进期间（`data-instant`）只留透明度过渡，
   * 位移不过渡，虚位先稳稳落在最终位置，再让克隆飞过去。
   * 坞里一条都没有时整条按 0 透明度藏着（见 `index.scss` 的 `data-empty`）：
   * 第一个条目到达、收起态展开时从 0 淡到 1，不在最终位置「啪」地出现。
   * 延后一帧是为了不把「渲染中同步改状态」当成一条连锁更新。
   */
  useEffect(() => {
    if (receivingIds.length === 0) {
      return undefined;
    }

    const frame = window.requestAnimationFrame(() => {
      setEditing(false);
      setOpen(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [receivingIds.length, setOpen]);

  /** 进入全屏先收掉程序坞与控件；退出时恢复进全屏前的展开态 */
  useEffect(() => {
    const inside = fullscreenCount > 0;

    if (inside && !fullscreenRef.current) {
      openBeforeFullscreenRef.current = open;
      setOpen(false);
      setEditing(false);
      resetMagnification(boxRef.current);
    } else if (!inside && fullscreenRef.current) {
      setOpen(openBeforeFullscreenRef.current);
    }

    fullscreenRef.current = inside;
  }, [fullscreenCount, open, setOpen]);

  /**
   * 指针距离放大：只沿底部横轴算距离，越近越大；位置固定不躲指针，重叠交给 z-index。
   * 直接写 CSS 变量，不走 React 状态，指针移动时不触发整条程序坞重渲染。
   */
  const handleMagnify = (event: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current;

    if (box === null || editActive) {
      return;
    }

    const boxRect = box.getBoundingClientRect();
    const pointer = event.clientX - boxRect.left;

    box.querySelectorAll<HTMLElement>('[data-dock-item]').forEach((item) => {
      /*
       * 强行 hover 态那一格固定停在 hover 倍率：按距离算会把它缩回去，
       * 「点它能恢复」的提示就看不出来了。
       */
      if (item.dataset.hover === 'true') {
        return;
      }

      const itemRect = item.getBoundingClientRect();
      const center = itemRect.left + itemRect.width / 2 - boxRect.left;
      const delta = center - pointer;
      const ratio = Math.max(0, 1 - Math.abs(delta) / reach);
      const scale = 1 + strength * ratio * ratio;

      item.style.setProperty('--dock-item-scale', String(scale));
      item.style.setProperty('z-index', String(Math.round(scale * 100)));
    });
  };

  const handleToggle = () => {
    const next = !open;

    setOpen(next);

    if (!next) {
      setEditing(false);
      resetMagnification(boxRef.current);
    }
  };

  const handleEditToggle = () => {
    const next = !editActive;

    setEditing(next);
    resetMagnification(boxRef.current);
  };

  /**
   * 清空：桶是「问一句」的入口，只开确认窗；编辑模式与展开态先不动，
   * 取消关掉这扇就回到原来的样子，用户接着编辑也行。
   */
  const handleClearRequest = () => {
    setClearConfirmOpen(true);
  };

  /** 确认清空：条目全走，编辑模式跟着退出（没有可编辑的格子了） */
  const handleClearConfirm = () => {
    setClearConfirmOpen(false);
    setEditing(false);
    resetMagnification(boxRef.current);
    clear();
  };

  const handleItemClick = (id: string) => {
    if (editActive) {
      if (entries.length <= 1) {
        setEditing(false);
      }

      remove(id);

      return;
    }

    restore(id);
  };

  return (
    <>
      <aside
        aria-hidden={showing && !hidden ? undefined : 'true'}
        aria-label="已收起的窗口"
        className={styles.dock}
        data-dock-dim={dimmed ? 'true' : undefined}
        data-dock-hidden={hidden ? 'true' : undefined}
        data-dock-open={showing ? 'true' : 'false'}
        data-editing={editActive ? 'true' : undefined}
        data-empty={empty ? 'true' : undefined}
        data-instant={receivingIds.length > 0 ? 'true' : undefined}
        onPointerLeave={() => resetMagnification(boxRef.current)}
        style={dockStyle}
      >
        <div className={styles.dockBox} onPointerMove={handleMagnify} ref={boxRef}>
          {groups.map((group, groupIndex) => (
            <Fragment key={group.kind}>
              {groupIndex > 0 ? (
                <span aria-hidden="true" className={styles.dockSeparator} />
              ) : null}
              {group.entries.map((entry) => {
                const Icon = DOCK_KIND_ICON[entry.kind];
                const active = activeEntryId === entry.id;
                /*
                 * 窗是这颗图标开的、内容却翻到了一条不在程序坞的：激活之上再叠 hover 态，
                 * 点它会装回自己的内容，而不是收起。
                 */
                const hovered = hoverEntryId === entry.id;
                const receiving = receivingIds.includes(entry.id);
                /** 停着但实例还在：再点不重新取数 */
                const parked = parkedEntryIds.includes(entry.id);
                /** 停着的那份已经解出元数据、点开即播：才点亮就绪次级小点 */
                const warm = warmEntryIds.includes(entry.id);
                let keptHint = '';

                if (parked && !active) {
                  keptHint = warm ? '（已就绪，点开即播）' : '（保留中，仍在读取）';
                }

                const label = resolveEntryLabel({
                  active,
                  editActive,
                  hovered,
                  keptHint,
                  title: entry.title,
                });
                /** 强行 hover 态：按满格 hover 倍率摆住并压过邻格，指针放大不覆盖它 */
                const hoverStyle = hovered
                  ? ({
                      '--dock-item-scale': String(DOCK_MAGNIFICATION),
                      zIndex: Math.round(DOCK_MAGNIFICATION * 100),
                    } as CSSProperties)
                  : undefined;

                return (
                  <Tooltip
                    key={entry.id}
                    label={label}
                    position="top"
                    transitionProps={{ duration: 80 }}
                    withArrow
                    withinPortal
                  >
                    <UnstyledButton
                      aria-label={label}
                      aria-pressed={editActive ? undefined : active}
                      className={styles.dockItem}
                      data-active={active ? 'true' : undefined}
                      data-dock-item={entry.id}
                      data-editing={editActive ? 'true' : undefined}
                      data-hover={hovered ? 'true' : undefined}
                      data-kind={entry.kind}
                      data-receiving={receiving ? 'true' : undefined}
                      disabled={receiving}
                      onClick={() => handleItemClick(entry.id)}
                      style={hoverStyle}
                    >
                      <span className={styles.dockIcon}>
                        <Icon size={iconSize} stroke={1.55} />
                      </span>
                      {editActive ? (
                        <span aria-hidden="true" className={styles.dockRemove}>
                          <span className={styles.dockRemoveIcon}>
                            <IconX size={15} stroke={2} />
                          </span>
                        </span>
                      ) : null}
                      {active && !receiving && !editActive ? (
                        <span aria-hidden="true" className={styles.dockDot} />
                      ) : null}
                      {parked && !warm && !active && !editActive ? (
                        <span aria-hidden="true" className={styles.dockWarm} />
                      ) : null}
                      {warm && !active && !editActive ? (
                        <span aria-hidden="true" className={styles.dockReady} />
                      ) : null}
                    </UnstyledButton>
                  </Tooltip>
                );
              })}
            </Fragment>
          ))}
        </div>
      </aside>

      <Controls
        count={entries.length}
        dim={dimmed}
        editing={editActive}
        empty={empty}
        hidden={controlsHidden}
        onClear={handleClearRequest}
        onEditToggle={handleEditToggle}
        onToggle={handleToggle}
        open={showing}
      />

      <ClearConfirm
        count={entries.length}
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={handleClearConfirm}
        opened={clearConfirmOpen}
      />
    </>
  );
};

export default DockBar;
