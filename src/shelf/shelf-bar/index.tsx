/**
 * 置物架条：底部悬浮的亮色毛玻璃盒子，macOS 式指针距离放大。
 *
 * 展开 / 收起记在 localStorage（`SHELF_OPEN_STORAGE_KEY`），状态住在 `ShelfProvider`：
 * 刷新后按上次的展开态出现，没写过时仍是默认收起；收进新窗口自动展开、进出全屏临时收起 / 恢复、
 * 全站快捷键 `J` 开合都改 provider 那一份，架条自己只按 `shelfOpen` 渲染、不读写存储。
 * 由右下角那颗 `IconApps` 按钮从下方滑出 / 收起，收进新窗口时自动展开一次。
 * 展开后右下角多出编辑与清空两颗按钮：编辑模式点图标不再打开，而是直接从置物架移除；
 * 清空按钮先弹二次确认（`ClearConfirm`），确认后才一次删掉全部条目。
 * 同一类窗口按种类分组摆在一起，组间画一道细线。打开 / 收起窗口的编排仍在 Provider 里。
 *
 * 条上只摆**后加入的** `SHELF_BAR_VISIBLE_ENTRIES` 颗：整架不设条数上限，多收的条目不进条、
 * 但仍在架里，置物架页（`/shelf`）全列——条是「最近用的那几扇」的快捷入口，不是架的全集。
 */

import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';
import { IconX } from '@tabler/icons-react';

import {
  SHELF_BAR_PADDING_Y,
  SHELF_EDGE_GAP,
  SHELF_ITEM_SIZE,
  SHELF_KIND_ICON,
  SHELF_MAGNIFICATION,
  SHELF_Z_INDEX,
} from '../constants';
import { useShelf } from '../hooks/useShelf';
import { useShelfBarShown } from '../hooks/useShelfBarShown';
import { shelfBarEntries } from '../utils/shelf-bar-entries';
import { groupShelfEntries } from '../utils/shelf-groups';
import type { ShelfWindowKind } from '../types';

import ClearConfirm from './clear-confirm';
import Controls from './controls';
import { resetMagnification } from './reset-magnification';

import styles from './index.scss';

/** 放大影响范围：以图标边长为基准，指针离得越远越接近原尺寸 */
const MAGNIFY_REACH_RATIO = 2.4;

/**
 * 置物架条目 tip 的三段文案：动作前缀、标题、就绪状态。
 *
 * 分段是为了分开配色（前缀压一档、标题满色、状态收成一枚 tag），所以整句另拼一份给
 * `aria-label`——读屏读不出分色，得拿完整的一句话。
 */
type ShelfEntryLabel = {
  /** 动作前缀：编辑态是移除，否则是恢复 / 收起 / 打开 */
  action: string;
  /** tip 里提亮的那一段：条目标题 */
  title: string;
  /** 视频条目的两档就绪状态：点开要不要重新读 */
  status: ShelfEntryReady | null;
  /** 整句说法：`aria-label` 用 */
  ariaLabel: string;
};

/** 视频条目就绪状态的两档：文案给 tag，`data-state` 让 scss 取色调 */
type ShelfEntryReady = 'ready' | 'cold';

const READY_TEXT: Record<ShelfEntryReady, string> = {
  ready: '已就绪',
  cold: '未就绪',
};

/**
 * 就绪状态：只有视频条目带一枚，说的是点开它还要不要等那一下。
 * 判据只看这条内容现在能不能直接出画——不看停泊实例在不在：实例被挤掉、过期，
 * 或者这一条本来是从列表收进来的，点开同样要重新读一遍，都算「未就绪」。
 * 开着的那一扇也带：窗里那份实例还没解出元数据时是「未就绪」，起播后同一枚翻成「已就绪」。
 */
const resolveStatus = ({
  kind,
  warm,
}: {
  kind: ShelfWindowKind;
  warm: boolean;
}): ShelfEntryReady | null => {
  if (kind !== 'video-preview') {
    return null;
  }

  return warm ? 'ready' : 'cold';
};

const resolveEntryLabel = ({
  active,
  editActive,
  hovered,
  kind,
  title,
  warm,
}: {
  active: boolean;
  editActive: boolean;
  hovered: boolean;
  kind: ShelfWindowKind;
  title: string;
  warm: boolean;
}): ShelfEntryLabel => {
  if (editActive) {
    return {
      action: '从置物架移除',
      ariaLabel: `从置物架移除「${title}」`,
      status: null,
      title,
    };
  }

  if (hovered) {
    return {
      action: '恢复到',
      ariaLabel: `恢复到「${title}」`,
      status: null,
      title,
    };
  }

  const status = resolveStatus({ kind, warm });
  const action = active ? '收起' : '打开';

  return {
    action,
    ariaLabel: `${action}「${title}」${status === null ? '' : `（${READY_TEXT[status]}）`}`,
    status,
    title,
  };
};

const ShelfBar = () => {
  const {
    activeEntryId,
    clear,
    shelfOpen,
    entries,
    fullscreenCount,
    hoverEntryId,
    nativeFullscreen,
    parkedEntryIds,
    receivingIds,
    remove,
    restore,
    toggleShelfOpen,
    warmEntryIds,
  } = useShelf();
  const [editing, setEditing] = useState(false);
  /**
   * 清空确认窗开着：垃圾桶点下去先问一句，确认后才走 `clear`。
   * 开着时遮罩（1040）压住架条与架窗，别的移除入口点不到，所以架变空只有本窗确认这一条路，
   * 开合就由它自己收口，不必再监听条目数。
   */
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const empty = entries.length === 0;
  /** 展开且有条目才算露出来：判据与弹窗的非全屏尺寸同一份（`useShelfBarShown`） */
  const showing = useShelfBarShown();
  const editActive = editing && showing;
  /** 全屏期间露出来的架条先减淡让出内容，指针回到条上再恢复；右下角控件仍然整个让开 */
  const dimmed = showing && (fullscreenCount > 0 || nativeFullscreen);
  const controlsHidden = nativeFullscreen || fullscreenCount > 0;
  /** 条上摆出来的那几颗：后加入的若干条，其余留在架里（见文件头） */
  const groups = groupShelfEntries(shelfBarEntries(entries));
  const reach = SHELF_ITEM_SIZE * MAGNIFY_REACH_RATIO;
  const strength = SHELF_MAGNIFICATION - 1;
  const iconSize = Math.max(20, Math.round(SHELF_ITEM_SIZE * 0.62));
  const shelfStyle = {
    '--shelf-gap': `${SHELF_EDGE_GAP}px`,
    '--shelf-item-size': `${SHELF_ITEM_SIZE}px`,
    '--shelf-padding-y': `${SHELF_BAR_PADDING_Y}px`,
    zIndex: SHELF_Z_INDEX,
  } as CSSProperties;

  /*
   * 收起、或往架里收进新窗口时退出编辑模式：按钮、快捷键 `J`、进入全屏都会把架条收起，
   * 收进的图标也不该带着「点一下即移除」的遮罩飞进来。
   * 这一次 setState 只收在这一类切换点上，不会自我循环。
   */
  useEffect(() => {
    if (shelfOpen && receivingIds.length === 0) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- 收起或开始收进时编辑模式必须失效，否则下次展开仍停在「点一下即移除」
    setEditing(false);

    if (!shelfOpen) {
      resetMagnification(boxRef.current);
    }
  }, [shelfOpen, receivingIds.length]);

  /**
   * 指针距离放大：只沿底部横轴算距离，越近越大；位置固定不躲指针，重叠交给 z-index。
   * 直接写 CSS 变量，不走 React 状态，指针移动时不触发整条置物架重渲染。
   */
  const handleMagnify = (event: PointerEvent<HTMLDivElement>) => {
    const box = boxRef.current;

    if (box === null || editActive) {
      return;
    }

    const boxRect = box.getBoundingClientRect();
    const pointer = event.clientX - boxRect.left;

    box.querySelectorAll<HTMLElement>('[data-shelf-item]').forEach((item) => {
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

      item.style.setProperty('--shelf-item-scale', String(scale));
      item.style.setProperty('z-index', String(Math.round(scale * 100)));
    });
  };

  /** 展开 / 收起走 provider 那一份状态：收起时退出编辑模式由上面的 effect 收口 */
  const handleToggle = () => {
    toggleShelfOpen();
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
        aria-hidden={showing ? undefined : 'true'}
        aria-label="已收起的窗口"
        className={styles.shelf}
        data-editing={editActive ? 'true' : undefined}
        data-empty={empty ? 'true' : undefined}
        data-instant={receivingIds.length > 0 ? 'true' : undefined}
        data-shelf-dim={dimmed ? 'true' : undefined}
        data-shelf-open={showing ? 'true' : 'false'}
        onPointerLeave={() => resetMagnification(boxRef.current)}
        style={shelfStyle}
      >
        <div className={styles.shelfBox} onPointerMove={handleMagnify} ref={boxRef}>
          {groups.map((group, groupIndex) => (
            <Fragment key={group.kind}>
              {groupIndex > 0 ? (
                <span aria-hidden="true" className={styles.shelfSeparator} />
              ) : null}
              {group.entries.map((entry) => {
                const Icon = SHELF_KIND_ICON[entry.kind];
                const active = activeEntryId === entry.id;
                /*
                 * 窗是这颗图标开的、内容却翻到了一条不在置物架的：激活之上再叠 hover 态，
                 * 点它会装回自己的内容，而不是收起。
                 */
                const hovered = hoverEntryId === entry.id;
                const receiving = receivingIds.includes(entry.id);
                /** 停着但实例还在：再点不重新取数 */
                const parked = parkedEntryIds.includes(entry.id);
                /** 停着的那份已经解出元数据、点开不用重读：才点亮就绪次级小点 */
                const warm = warmEntryIds.includes(entry.id);
                const entryLabel = resolveEntryLabel({
                  active,
                  editActive,
                  hovered,
                  kind: entry.kind,
                  title: entry.title,
                  warm,
                });
                /** 强行 hover 态：按满格 hover 倍率摆住并压过邻格，指针放大不覆盖它 */
                const hoverStyle = hovered
                  ? ({
                      '--shelf-item-scale': String(SHELF_MAGNIFICATION),
                      zIndex: Math.round(SHELF_MAGNIFICATION * 100),
                    } as CSSProperties)
                  : undefined;

                return (
                  <Tooltip
                    key={entry.id}
                    label={
                      <>
                        <span className="app-tip-action">
                          {entryLabel.action}
                        </span>
                        <span className="app-tip-name">
                          {`「${entryLabel.title}」`}
                        </span>
                        {entryLabel.status === null ? null : (
                          <span
                            className={styles.entryTipTag}
                            data-state={entryLabel.status}
                          >
                            {READY_TEXT[entryLabel.status]}
                          </span>
                        )}
                      </>
                    }
                    position="top"
                    transitionProps={{ duration: 80 }}
                    withArrow
                    withinPortal
                  >
                    <UnstyledButton
                      aria-label={entryLabel.ariaLabel}
                      aria-pressed={editActive ? undefined : active}
                      className={styles.shelfItem}
                      data-active={active ? 'true' : undefined}
                      data-editing={editActive ? 'true' : undefined}
                      data-hover={hovered ? 'true' : undefined}
                      data-kind={entry.kind}
                      data-receiving={receiving ? 'true' : undefined}
                      data-shelf-item={entry.id}
                      disabled={receiving}
                      onClick={() => handleItemClick(entry.id)}
                      style={hoverStyle}
                    >
                      <span className={styles.shelfIcon}>
                        <Icon size={iconSize} stroke={1.55} />
                      </span>
                      {editActive ? (
                        <span aria-hidden="true" className={styles.shelfRemove}>
                          <span className={styles.shelfRemoveIcon}>
                            <IconX size={15} stroke={2} />
                          </span>
                        </span>
                      ) : null}
                      {active && !receiving && !editActive ? (
                        <span aria-hidden="true" className={styles.shelfDot} />
                      ) : null}
                      {parked && !warm && !active && !editActive ? (
                        <span aria-hidden="true" className={styles.shelfWarm} />
                      ) : null}
                      {warm && !active && !editActive ? (
                        <span aria-hidden="true" className={styles.shelfReady} />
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

export default ShelfBar;
